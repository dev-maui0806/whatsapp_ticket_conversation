const express = require('express');
const router = express.Router();
const WhatsAppService = require('../services/whatsappService');
const TicketService = require('../services/ticketService');
const { executeQuery } = require('../config/database');

// Initialize services
const whatsappService = new WhatsAppService();
const ticketService = new TicketService();

// Webhook verification endpoint
router.get('/', (req, res) => {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    console.log('Webhook verification request:', { mode, token, challenge });

    const verificationResult = whatsappService.verifyWebhook(mode, token, challenge);
    
    if (verificationResult) {
        console.log('✅ Webhook verified successfully');
        res.status(200).send(challenge);
    } else {
        console.log('❌ Webhook verification failed');
        res.status(403).json({ error: 'Verification failed' });
    }
});

// Webhook endpoint for receiving messages
router.post('/', async (req, res) => {
    try {
        console.log('📨 Received webhook:', JSON.stringify(req.body, null, 2));

        // Log webhook data to database
        const logQuery = 'INSERT INTO webhook_logs (webhook_data) VALUES (?)';
        await executeQuery(logQuery, [JSON.stringify(req.body)]);

        // Process webhook data
        const messages = whatsappService.processWebhook(req.body);
        
        if (messages.length === 0) {
            console.log('No messages to process');
            return res.status(200).json({ status: 'success', message: 'No messages to process' });
        }

        // Process each message
        const results = [];
        for (const message of messages) {
            console.log(`Processing message from ${message.from}: ${message.text}`);
            
            const result = await ticketService.processIncomingMessage(message);
            results.push({
                messageId: message.id,
                from: message.from,
                success: result.success,
                error: result.error || null
            });
        }

        console.log('✅ Webhook processed successfully');
        res.status(200).json({ 
            status: 'success', 
            processed: results.length,
            results: results
        });

    } catch (error) {
        console.error('❌ Webhook processing error:', error);
        
        // Log error to database
        const logQuery = 'INSERT INTO webhook_logs (webhook_data, processed, error_message) VALUES (?, ?, ?)';
        await executeQuery(logQuery, [JSON.stringify(req.body), false, error.message]);
        
        res.status(500).json({ 
            status: 'error', 
            error: error.message 
        });
    }
});

// Test endpoint to send a message
router.post('/test-message', async (req, res) => {
    try {
        const { phoneNumber, message } = req.body;
        
        if (!phoneNumber || !message) {
            return res.status(400).json({ 
                error: 'Phone number and message are required' 
            });
        }

        const result = await whatsappService.sendMessage(phoneNumber, message);
        
        res.status(200).json({
            success: result.success,
            data: result.data,
            error: result.error
        });
    } catch (error) {
        console.error('Test message error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Endpoint to get webhook logs
router.get('/webhook-logs', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const offset = (page - 1) * limit;

        const query = `
            SELECT id, webhook_data, processed, error_message, created_at
            FROM webhook_logs
            ORDER BY created_at DESC
            LIMIT ? OFFSET ?
        `;

        const result = await executeQuery(query, [limit, offset]);
        
        if (result.success) {
            res.status(200).json({
                success: true,
                data: result.data,
                page: page,
                limit: limit
            });
        } else {
            res.status(500).json({ error: result.error });
        }
    } catch (error) {
        console.error('Error fetching webhook logs:', error);
        res.status(500).json({ error: error.message });
    }
});

// Health check endpoint
router.get('/health', (req, res) => {
    res.status(200).json({ 
        status: 'healthy', 
        timestamp: new Date().toISOString(),
        service: 'WhatsApp Webhook Service'
    });
});

module.exports = router;
