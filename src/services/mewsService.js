const config = require('../config/env');

/**
 * Mews API Service
 * Handles all communication with the Mews PMS API
 */
class MewsService {
  constructor() {
    this.baseUrl = (config.mews.baseUrl || 'https://api.mews-demo.com/api/connector/v1').replace(/\/$/, '');
    this.clientToken = config.mews.clientToken || '';
    this.accessToken = config.mews.accessToken || '';
  }

  /**
   * Generic request handler for Mews API
   */
  async _request(endpoint, data = {}) {
    try {
      const payload = {
        ClientToken: this.clientToken,
        AccessToken: this.accessToken,
        ...data
      };

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);

      const response = await fetch(`${this.baseUrl}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      clearTimeout(timeout);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.Message || `Mews API Error: ${response.status}`);
      }

      return result;
    } catch (error) {
      console.error(`Mews API Request Failed [${endpoint}]:`, error.message);
      throw error;
    }
  }

  /**
   * 1. Get Guest Profile
   */
  async getGuestProfile(email) {
    return this._request('/customers/getAll', {
      Emails: [email]
    });
  }

  /**
   * 2. Get Reservation
   */
  async getReservation(reservationId) {
    return this._request('/reservations/get', {
      ReservationIds: [reservationId]
    });
  }

  /**
   * 3. Get Guest Stay Details
   */
  async getStayDetails(customerId) {
    return this._request('/reservations/getAll', {
      CustomerIds: [customerId],
      States: ['Confirmed', 'CheckedIn', 'CheckedOut']
    });
  }

  /**
   * 4. Get Room Availability
   */
  async getRoomAvailability(startUtc, endUtc) {
    return this._request('/resourceBlocks/getAll', {
      StartUtc: startUtc,
      EndUtc: endUtc
    });
  }

  /**
   * 5. Get Arrival/Departure
   */
  async getArrivalsDepartures(startUtc, endUtc) {
    return this._request('/reservations/getAll', {
      StartUtc: startUtc,
      EndUtc: endUtc,
      Extent: {
        Reservations: true,
        Customers: true
      }
    });
  }

  /**
   * 6. Post Charges To Guest Folio
   */
  async postCharge(customerId, amount, currency, serviceId) {
    return this._request('/orders/create', {
      CustomerId: customerId,
      Items: [{
        ServiceId: serviceId,
        Amount: {
          Currency: currency,
          Value: amount
        }
      }]
    });
  }

  /**
   * 7. Create Service Reservation
   */
  async createServiceReservation(customerId, serviceId, startUtc, endUtc) {
    return this._request('/reservations/create', {
      CustomerId: customerId,
      ServiceId: serviceId,
      StartUtc: startUtc,
      EndUtc: endUtc
    });
  }

  /**
   * 8. Send Payment Link
   */
  async sendPaymentLink(customerId, amount, currency) {
    return this._request('/paymentRequests/create', {
      CustomerId: customerId,
      Amount: {
        Currency: currency,
        Value: amount
      }
    });
  }

  /**
   * 9. Update Guest Notes
   */
  async updateGuestNotes(customerId, notes) {
    return this._request('/customers/update', {
      CustomerId: customerId,
      Notes: notes
    });
  }

  /**
   * 10. Get Hotel Occupancy
   */
  async getOccupancy(startUtc, endUtc) {
    return this._request('/reports/occupancy/get', {
      StartUtc: startUtc,
      EndUtc: endUtc
    });
  }

  /**
   * Verify Connection
   */
  async testConnection() {
    return this._request('/configuration/get', {});
  }
}

module.exports = new MewsService();
