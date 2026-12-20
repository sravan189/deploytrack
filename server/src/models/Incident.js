import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true, index: true },
  title: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
  description: { type: String, trim: true, maxlength: 2000, default: '' },
  severity: { type: String, enum: ['low', 'medium', 'high', 'critical'], required: true },
  status: { type: String, enum: ['open', 'investigating', 'resolved'], default: 'open' },
  relatedDeployment: { type: mongoose.Schema.Types.ObjectId, ref: 'Deployment', default: null },
  reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  resolutionNotes: { type: String, trim: true, maxlength: 2000, default: '' },
  resolvedAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });
schema.index({ service: 1, status: 1 });
schema.index({ severity: 1, status: 1 });
schema.pre('validate', function validateResolution() {
  if (this.status === 'resolved' && !this.resolutionNotes?.trim()) this.invalidate('resolutionNotes', 'Resolution notes are required to resolve an incident.');
});
export default mongoose.model('Incident', schema);
