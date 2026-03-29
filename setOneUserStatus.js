import 'dotenv/config';
import mongoose from 'mongoose';
import Task from './models/Task.js';

async function run() {
    await mongoose.connect(process.env.MONGO_URI);
    const taskId = '69c91558e2463cab7dce4a99';
    const task = await Task.findById(taskId);
    task.assigneeStatuses = task.assigneeStatuses.map(as => ({
        ...as,
        status: as.user.toString() === '69c915cde2463cab7dce4b8d' ? 'Completed' : 'Pending'
    }));
    await task.save();
    console.log('assigneeStatuses now', task.assigneeStatuses);
    const user1 = '69c915cde2463cab7dce4b8d';
    const user2 = '69c9035cdffec76adc25fa3e';
    const p1 = await Task.countDocuments({ assignedTo: user1, assigneeStatuses: { $elemMatch: { user: user1, status: 'Completed' } } });
    const p2 = await Task.countDocuments({ assignedTo: user2, assigneeStatuses: { $elemMatch: { user: user2, status: 'Completed' } } });
    console.log('user1 completed', p1, 'user2 completed', p2);
    await mongoose.disconnect();
}
run().catch(err => { console.error(err); process.exit(1); });