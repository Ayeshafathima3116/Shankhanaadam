import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    seq: { type: Number, required: true, default: 0 },
  },
  { versionKey: false }
);

/**
 * Atomically increments and returns the next sequence integer for a named counter.
 * Guarantees no duplicate or reused sequence numbers under concurrent load.
 */
counterSchema.statics.getNextSequence = async function getNextSequence(counterName) {
  const updated = await this.findOneAndUpdate(
    { _id: counterName },
    { $inc: { seq: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  return updated.seq;
};

export default mongoose.model('Counter', counterSchema);
