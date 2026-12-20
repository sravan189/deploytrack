import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true, index: true },
  version: { type: String, required: true, match: /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/ },
  environment: { type: String, enum: ['dev', 'staging', 'production'], required: true },
  status: { type: String, enum: ['pending', 'success', 'failed', 'rolled_back'], default: 'pending' },
  commitSha: { type: String, match: /^[a-fA-F0-9]{7,40}$/ },
  notes: { type: String, maxlength: 1000, default: '' },
  deployedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  startedAt: { type: Date, default: Date.now },
  finishedAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });
schema.index({ service: 1, environment: 1, version: 1 }, { unique: true });
schema.index({ service: 1, createdAt: -1 });
schema.index({ environment: 1, status: 1 });
export default mongoose.model('Deployment', schema);
