import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectDB } from './config/db.js';
import chatRoutes from './routes/chat.js';
import researchRoutes from './routes/research.js';
import sessionRoutes from './routes/session.js';
import { errorHandler } from './middleware/errorHandler.js';
import { rateLimiter } from './middleware/rateLimiter.js';

dotenv.config();

const app = express();

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(rateLimiter);

// Connect to MongoDB
connectDB();

// Routes
app.use('/api/chat', chatRoutes);
app.use('/api/research', researchRoutes);
app.use('/api/sessions', sessionRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    service: 'Curalink API',
    timestamp: new Date().toISOString()
  });
});

// Error handling
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🏥 Curalink backend running on port ${PORT}`);
  console.log(`🤖 LLM: ${process.env.OLLAMA_MODEL || 'mistral'} via Ollama`);
});

export default app;
