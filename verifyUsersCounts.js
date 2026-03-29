import 'dotenv/config';
import mongoose from 'mongoose';
import Task from './models/Task.js';
import User from './models/User.js';

async function run() {
    await mongoose.connect(process.env.MONGO_URI);
    const users = await User.find({ role: 'member' });
    for (const u of users) {
        const uId = u._id;
        const pending = await Task.countDocuments({ assignedTo: uId, assigneeStatuses: { $elemMatch: { user: uId, status: 'Pending' } } });
        const inProgress = await Task.countDocuments({ assignedTo: uId, assigneeStatuses: { $elemMatch: { user: uId, status: 'In Progress' } } });
        const completed = await Task.countDocuments({ assignedTo: uId, assigneeStatuses: { $elemMatch: { user: uId, status: 'Completed' } } });
        console.log('user', u.email, 'pending', pending, 'inProgress', inProgress, 'completed', completed);
    }
    await mongoose.disconnect();
}

run().catch((err) => { console.error(err); process.exit(1); });