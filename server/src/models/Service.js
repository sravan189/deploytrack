import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
  description: { type: String, trim: true, maxlength: 500, default: '' },
  repoUrl: { type: String, trim: true, maxlength: 300, default: '' },
  ownerTeam: { type: String, trim: true, maxlength: 60, default: '' },
  criticality: { type: String, enum: ['tier1', 'tier2', 'tier3'], default: 'tier2' },
  availabilityTarget: { type: Number, min: 99, max: 99.999, default: 99.9 },
  techStack: { type: [String], default: [] },
  status: { type: String, enum: ['active', 'archived'], default: 'active' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true, versionKey: false });
schema.index({ status: 1, updatedAt: -1 });
schema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });
export default mongoose.model('Service', schema);
