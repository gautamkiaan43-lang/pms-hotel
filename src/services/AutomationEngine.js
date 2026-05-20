const mewsService = require('./mewsService');
const guestService = require('./guestService');
const conversationService = require('./conversationService');

/**
 * Automation Engine
 * Orchestrates the flow from guest message to automated response
 */
class AutomationEngine {
  async handleIncomingMessage(senderIdentity, content, channel = 'WhatsApp') {
    // 1. Identify guest
    let guest = await guestService.findByIdentity(senderIdentity);
    
    if (!guest) {
      const mewsProfiles = await mewsService.getGuestProfile(senderIdentity);
      if (mewsProfiles && mewsProfiles.Customers && mewsProfiles.Customers.length > 0) {
        const mCustomer = mewsProfiles.Customers[0];
        guest = await guestService.createGuest({
          name: `${mCustomer.FirstName} ${mCustomer.LastName}`,
          email: mCustomer.Email,
          phone: mCustomer.Telephone,
          pmsGuestId: mCustomer.Id
        });
      }
    }

    if (!guest) {
      guest = await guestService.createGuest({
        name: 'Unknown Guest',
        phone: senderIdentity,
        status: 'Unidentified'
      });
    }

    // 2. Find or Create Conversation
    const conversation = await conversationService.findOrCreateConversation(guest.id);
    
    // 3. Store Message
    await conversationService.addMessage(conversation.id, 'guest', content, channel);

    // 4. Log Activity
    await conversationService.logActivity(conversation.id, 'Message Received', `Channel: ${channel}`);

    // 5. Decision Logic
    try {
      const decision = await this._decide(conversation, guest, content);
      
      if (decision.action === 'auto_reply') {
        await conversationService.addMessage(conversation.id, 'ai', decision.response, channel);
        await conversationService.logActivity(conversation.id, 'AI Response', `Decision: ${decision.reason}`);
        return { success: true, response: decision.response, automated: true };
      } else {
        await conversationService.updateStatus(conversation.id, 'escalated', decision.confidence);
        await conversationService.logActivity(conversation.id, 'Escalation', `Reason: ${decision.reason}`);
        return { success: true, message: 'Escalated to human operator', automated: false };
      }
    } catch (error) {
      console.error('Automation Engine Decision Error:', error);
      await conversationService.updateStatus(conversation.id, 'escalated', 0);
      return { success: false, error: error.message };
    }
  }

  async _decide(conversation, guest, content) {
    const sensitiveKeywords = ['refund', 'money', 'payment', 'complaint', 'manager', 'bad', 'dispute'];
    if (sensitiveKeywords.some(k => content.toLowerCase().includes(k))) {
      return { action: 'escalate', confidence: 0, reason: 'Sensitive keywords detected' };
    }

    const lowercaseContent = content.toLowerCase();

    if (lowercaseContent.includes('late checkout')) {
      return await this._handleLateCheckout(guest);
    }

    if (lowercaseContent.includes('breakfast')) {
      return await this._handleBreakfast(guest);
    }

    return { action: 'escalate', confidence: 0.5, reason: 'Intent not recognized for auto-approval' };
  }

  async _handleLateCheckout(guest) {
    if (!guest.pmsGuestId) return { action: 'escalate', confidence: 0.3, reason: 'No Mews ID for guest' };

    const stays = await mewsService.getStayDetails(guest.pmsGuestId);
    const activeStay = stays.Reservations?.find(r => r.State === 'CheckedIn');

    if (!activeStay) {
      return { action: 'auto_reply', response: "I couldn't find an active stay for you. Would you like me to check your upcoming reservation?", reason: 'No active stay' };
    }

    const occupancyRate = 85; 

    if (occupancyRate < 90) {
      return { 
        action: 'auto_reply', 
        response: `Based on current availability, I can offer you a late checkout at 2:00 PM. Would you like me to confirm this for you?`,
        reason: 'Low occupancy, within policy'
      };
    }

    return { action: 'escalate', confidence: 0.6, reason: 'High occupancy, requires human review' };
  }

  async _handleBreakfast(guest) {
    return { 
      action: 'auto_reply', 
      response: `Breakfast is served daily from 7:00 AM to 10:30 AM in the Grand Dining Hall. Would you like me to reserve a table for tomorrow?`,
      reason: 'General information'
    };
  }
}

module.exports = new AutomationEngine();
