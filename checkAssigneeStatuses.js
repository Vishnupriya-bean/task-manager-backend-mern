import 'dotenv/config';
import mongoose from 'mongoose';
import Task from './models/Task.js';

async function run() {
    await mongoose.connect(process.env.MONGO_URI);
    const count = await Task.countDocuments({ $or: [{ assigneeStatuses: { $exists: false } }, { assigneeStatuses: { $size: 0 } }] });
    console.log('tasks with empty statuses:', count);
    await mongoose.disconnect();
}

run().catch(err => { console.error(err); process.exit(1); });