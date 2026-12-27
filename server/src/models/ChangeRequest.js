import mongoose from 'mongoose';

const eventSchema = new mongoose.Schema({
  type: { type: String, enum: ['proposed', 'edited', 'submitted', 'approved', 'changes_requested'], required: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  message: { type: String, trim: true, maxlength: 300, default: '' },
  createdAt: { type: Date, default: Date.now },
}, { _id: true });

const schema = new mongoose.Schema({
  service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true, index: true },
  title: { type: String, required: true, trim: true, minlength: 8, maxlength: 120 },
  summary: { type: String, required: true, trim: true, minlength: 20, maxlength: 1600 },
  environment: { type: String, enum: ['dev', 'staging', 'production'], required: true },
  category: { type: String, enum: ['feature', 'maintenance', 'data', 'security', 'infrastructure'], required: true },
  impact: { type: String, enum: ['low', 'moderate', 'high'], required: true },
  plannedFor: { type: Date, required: true },
  commitSha: { type: String, match: /^[a-fA-F0-9]{7,40}$/, default: '' },
  controls: {
    testsPassed: { type: Boolean, default: false },
    stagingVerified: { type: Boolean, default: false },
    monitoringReady: { type: Boolean, default: false },
  },
  rollbackPlan: { type: String, required: true, trim: true, minlength: 20, maxlength: 1200 },
  risk: {
    score: { type: Number, min: 0, max: 100, required: true },
    tier: { type: String, enum: ['low', 'moderate', 'high'], required: true },
    drivers: { type: [String], default: [] },
  },
  status: { type: String, enum: ['draft', 'in_review', 'approved', 'changes_requested'], default: 'draft', index: true },
  proposedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reviewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  reviewNote: { type: String, trim: true, maxlength: 600, default: '' },
  events: { type: [eventSchema], default: [] },
}, { timestamps: true, versionKey: false });

schema.index({ status: 1, plannedFor: 1 });
schema.index({ service: 1, createdAt: -1 });
export default mongoose.model('ChangeRequest', schema);
