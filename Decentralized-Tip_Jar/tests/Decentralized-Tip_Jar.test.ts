import { describe, it, expect, beforeEach } from 'vitest'

// Mock contract interface - in reality this would be your contract wrapper
class TipJarContract {
  constructor() {
    this.jars = new Map()
    this.tips = new Map()
    this.userTips = new Map()
    this.nextJarId = 1
    this.globalTimestamp = 1
    this.jarTipCounters = new Map()
    this.contractOwner = 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM'
  }

  createJar(title, description, sender) {
    if (!title || title.length === 0) {
      return { error: 'ERR-INVALID-AMOUNT' }
    }

    const jarId = this.nextJarId
    const timestamp = this.globalTimestamp++

    this.jars.set(jarId, {
      creator: sender,
      title,
      description,
      totalTips: 0,
      tipCount: 0,
      createdAt: timestamp
    })

    this.jarTipCounters.set(jarId, { nextTipId: 1 })
    this.nextJarId++

    return { success: jarId }
  }

  sendTip(jarId, amount, message, sender) {
    if (amount <= 0) {
      return { error: 'ERR-INVALID-AMOUNT' }
    }

    const jar = this.jars.get(jarId)
    if (!jar) {
      return { error: 'ERR-NOT-FOUND' }
    }

    const tipCounter = this.jarTipCounters.get(jarId)
    const tipId = tipCounter.nextTipId
    const timestamp = this.globalTimestamp++

    // Record the tip
    this.tips.set(`${jarId}-${tipId}`, {
      tipper: sender,
      amount,
      message,
      timestamp
    })

    // Update jar statistics
    jar.totalTips += amount
    jar.tipCount++

    // Update tip counter
    tipCounter.nextTipId++

    // Update user tips
    const userStats = this.userTips.get(sender) || { totalGiven: 0, tipsCount: 0 }
    userStats.totalGiven += amount
    userStats.tipsCount++
    this.userTips.set(sender, userStats)

    return { success: tipId }
  }

  getJar(jarId) {
    return this.jars.get(jarId) || null
  }

  getTip(jarId, tipId) {
    return this.tips.get(`${jarId}-${tipId}`) || null
  }

  getUserTips(user) {
    return this.userTips.get(user) || { totalGiven: 0, tipsCount: 0 }
  }

  getNextJarId() {
    return this.nextJarId
  }
}

describe('Decentralized Tip Jar Contract', () => {
  let contract
  const creator = 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM'
  const tipper = 'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG'

  beforeEach(() => {
    contract = new TipJarContract()
  })

  describe('Creating Tip Jars', () => {
    it('should create a jar successfully', () => {
      const result = contract.createJar('My Content', 'Tips for my blog', creator)
      
      expect(result.success).toBe(1)
      expect(contract.getNextJarId()).toBe(2)
      
      const jar = contract.getJar(1)
      expect(jar).toEqual({
        creator,
        title: 'My Content',
        description: 'Tips for my blog',
        totalTips: 0,
        tipCount: 0,
        createdAt: 1
      })
    })

    it('should reject jar with empty title', () => {
      const result = contract.createJar('', 'Description', creator)
      
      expect(result.error).toBe('ERR-INVALID-AMOUNT')
    })

    it('should assign incremental jar IDs', () => {
      const jar1 = contract.createJar('Jar 1', 'First jar', creator)
      const jar2 = contract.createJar('Jar 2', 'Second jar', creator)
      
      expect(jar1.success).toBe(1)
      expect(jar2.success).toBe(2)
    })
  })

  describe('Sending Tips', () => {
    beforeEach(() => {
      contract.createJar('Test Jar', 'Test description', creator)
    })

    it('should send a tip successfully', () => {
      const result = contract.sendTip(1, 100, 'Great content!', tipper)
      
      expect(result.success).toBe(1)
      
      const jar = contract.getJar(1)
      expect(jar.totalTips).toBe(100)
      expect(jar.tipCount).toBe(1)
      
      const tip = contract.getTip(1, 1)
      expect(tip).toEqual({
        tipper,
        amount: 100,
        message: 'Great content!',
        timestamp: 2
      })
    })

    it('should reject zero amount tips', () => {
      const result = contract.sendTip(1, 0, 'No tip', tipper)
      
      expect(result.error).toBe('ERR-INVALID-AMOUNT')
    })

    it('should reject tips to non-existent jars', () => {
      const result = contract.sendTip(999, 100, 'Tip', tipper)
      
      expect(result.error).toBe('ERR-NOT-FOUND')
    })

    it('should track user tip statistics', () => {
      contract.sendTip(1, 50, 'Tip 1', tipper)
      contract.sendTip(1, 75, 'Tip 2', tipper)
      
      const userStats = contract.getUserTips(tipper)
      expect(userStats).toEqual({
        totalGiven: 125,
        tipsCount: 2
      })
    })
  })

  describe('Multiple Tips', () => {
    beforeEach(() => {
      contract.createJar('Multi-tip Jar', 'Test jar', creator)
    })

    it('should handle multiple tips correctly', () => {
      contract.sendTip(1, 25, 'First tip', tipper)
      contract.sendTip(1, 30, 'Second tip', tipper)
      contract.sendTip(1, 45, 'Third tip', tipper)
      
      const jar = contract.getJar(1)
      expect(jar.totalTips).toBe(100)
      expect(jar.tipCount).toBe(3)
      
      // Check individual tips
      expect(contract.getTip(1, 1).amount).toBe(25)
      expect(contract.getTip(1, 2).amount).toBe(30)
      expect(contract.getTip(1, 3).amount).toBe(45)
    })
  })

  describe('Read-only Functions', () => {
    it('should return null for non-existent jar', () => {
      expect(contract.getJar(999)).toBeNull()
    })

    it('should return null for non-existent tip', () => {
      expect(contract.getTip(1, 999)).toBeNull()
    })

    it('should return default stats for users with no tips', () => {
      const stats = contract.getUserTips('ST3NBRSFKX28FQ2ZJ1MAKX58HKHSDGNV5N7R21XCP')
      expect(stats).toEqual({ totalGiven: 0, tipsCount: 0 })
    })
  })
})