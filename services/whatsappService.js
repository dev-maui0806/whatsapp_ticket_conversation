const axios = require('axios');
require('dotenv').config();

class WhatsAppService {
    constructor() {
        this.apiUrl = process.env.WHATSAPP_API_URL;
        this.accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
        this.phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
        this.verifyToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || 'test_verify_token_12345';
    }

    // Send text message
    async sendMessage(phoneNumber, message) {
        try {
            // Avoid external API calls in local/test to prevent timeouts
            if (!this.apiUrl || !this.accessToken || !this.phoneNumberId || process.env.NODE_ENV !== 'production') {
                return { success: true, mocked: true };
            }
            const url = `${this.apiUrl}/${this.phoneNumberId}/messages`;
            
            const payload = {
                messaging_product: "whatsapp",
                to: phoneNumber,
                type: "text",
                text: {
                    body: message
                }
            };

            const response = await axios.post(url, payload, {
                headers: {
                    'Authorization': `Bearer ${this.accessToken}`,
                    'Content-Type': 'application/json'
                },
                timeout: 4000
            });

            return {
                success: true,
                messageId: response.data.messages[0].id,
                data: response.data
            };
        } catch (error) {
            console.error('WhatsApp API Error:', error.response?.data || error.message);
            return {
                success: false,
                error: error.response?.data || error.message
            };
        }
    }

    // Send template message
    async sendTemplateMessage(phoneNumber, templateName, languageCode = 'en_US', components = []) {
        try {
            const url = `${this.apiUrl}/${this.phoneNumberId}/messages`;
            
            const payload = {
                messaging_product: "whatsapp",
                to: phoneNumber,
                type: "template",
                template: {
                    name: templateName,
                    language: {
                        code: languageCode
                    },
                    components: components
                }
            };

            const response = await axios.post(url, payload, {
                headers: {
                    'Authorization': `Bearer ${this.accessToken}`,
                    'Content-Type': 'application/json'
                }
            });

            return {
                success: true,
                messageId: response.data.messages[0].id,
                data: response.data
            };
        } catch (error) {
            console.error('WhatsApp Template API Error:', error.response?.data || error.message);
            return {
                success: false,
                error: error.response?.data || error.message
            };
        }
    }

    // Send interactive message (buttons)
    async sendInteractiveMessage(phoneNumber, headerText, bodyText, footerText, buttons) {
        try {
            // Avoid external API calls in local/test to prevent timeouts
            if (!this.apiUrl || !this.accessToken || !this.phoneNumberId || process.env.NODE_ENV !== 'production') {
                return { success: true, mocked: true };
            }
            const url = `${this.apiUrl}/${this.phoneNumberId}/messages`;
            
            const payload = {
                messaging_product: "whatsapp",
                to: phoneNumber,
                type: "interactive",
                interactive: {
                    type: "button",
                    header: {
                        type: "text",
                        text: headerText
                    },
                    body: {
                        text: bodyText
                    },
                    footer: {
                        text: footerText
                    },
                    action: {
                        buttons: buttons.map((button, index) => ({
                            type: "reply",
                            reply: {
                                id: button.id,
                                title: button.title
                            }
                        }))
                    }
                }
            };

            const response = await axios.post(url, payload, {
                headers: {
                    'Authorization': `Bearer ${this.accessToken}`,
                    'Content-Type': 'application/json'
                },
                timeout: 4000
            });

            return {
                success: true,
                messageId: response.data.messages[0].id,
                data: response.data
            };
        } catch (error) {
            console.error('WhatsApp Interactive API Error:', error.response?.data || error.message);
            return {
                success: false,
                error: error.response?.data || error.message
            };
        }
    }

    // Send list message
    async sendListMessage(phoneNumber, headerText, bodyText, footerText, buttonText, sections) {
        try {
            const url = `${this.apiUrl}/${this.phoneNumberId}/messages`;
            
            const payload = {
                messaging_product: "whatsapp",
                to: phoneNumber,
                type: "interactive",
                interactive: {
                    type: "list",
                    header: {
                        type: "text",
                        text: headerText
                    },
                    body: {
                        text: bodyText
                    },
                    footer: {
                        text: footerText
                    },
                    action: {
                        button: buttonText,
                        sections: sections
                    }
                }
            };

            const response = await axios.post(url, payload, {
                headers: {
                    'Authorization': `Bearer ${this.accessToken}`,
                    'Content-Type': 'application/json'
                }
            });

            return {
                success: true,
                messageId: response.data.messages[0].id,
                data: response.data
            };
        } catch (error) {
            console.error('WhatsApp List API Error:', error.response?.data || error.message);
            return {
                success: false,
                error: error.response?.data || error.message
            };
        }
    }

    // Verify webhook
    verifyWebhook(mode, token, challenge) {
        if (mode === 'subscribe' && token === this.verifyToken) {
            return challenge;
        }
        return null;
    }

    // Process incoming webhook
    processWebhook(webhookData) {
        try {
            const entry = webhookData.entry[0];
            const changes = entry.changes[0];
            const value = changes.value;

            if (value.messages) {
                return value.messages.map(message => ({
                    id: message.id,
                    from: message.from,
                    timestamp: message.timestamp,
                    type: message.type,
                    text: message.text?.body || '',
                    image: message.image,
                    document: message.document,
                    audio: message.audio,
                    video: message.video,
                    location: message.location,
                    contacts: message.contacts,
                    context: message.context
                }));
            }

            if (value.statuses) {
                return value.statuses.map(status => ({
                    id: status.id,
                    status: status.status,
                    timestamp: status.timestamp,
                    recipient_id: status.recipient_id,
                    conversation: status.conversation,
                    pricing: status.pricing
                }));
            }

            return [];
        } catch (error) {
            console.error('Webhook processing error:', error);
            return [];
        }
    }

    // Format phone number for WhatsApp API
    formatPhoneNumber(phoneNumber) {
        // Remove all non-digit characters
        let cleaned = phoneNumber.replace(/\D/g, '');
        
        // Add country code if not present (assuming India +91)
        if (cleaned.length === 10) {
            cleaned = '91' + cleaned;
        }
        
        return cleaned;
    }
}

module.exports = WhatsAppService;
