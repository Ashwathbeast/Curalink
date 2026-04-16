import mongoose from 'mongoose';

const MessageSchema = new mongoose.Schema({
  role: { type: String, enum: ['user', 'assistant'], required: true },
  content: { type: String, required: true },
  metadata: {
    query: String,
    disease: String,
    publicationsCount: Number,
    trialsCount: Number,
    sources: [{ title: String, url: String, source: String }]
  },
  timestamp: { type: Date, default: Date.now }
});

const SessionSchema = new mongoose.Schema({
  sessionId: { type: String, required: true, unique: true, index: true },
  patientContext: {
    name: String,
    disease: String,
    location: String,
    additionalContext: String
  },
  messages: [MessageSchema],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

SessionSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

export default mongoose.model('Session', SessionSchema);
