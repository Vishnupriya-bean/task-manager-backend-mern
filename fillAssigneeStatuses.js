import 'dotenv/config';
import mongoose from 'mongoose';
import Task from './models/Task.js';

async function run() {
    await mongoose.connect(process.env.MONGO_URI);
    const tasks = await Task.find();
    let updated = 0;
    for (const task of tasks) {
        if (!Array.isArray(task.assigneeStatuses) || task.assigneeStatuses.length === 0) {
            const status = task.status || 'Pending';
            task.assigneeStatuses = (task.assignedTo || []).map((uId) => ({
                user: uId,
                status,
                completedAt: status === 'Completed' ? new Date() : undefined,
            }));
            await task.save();
            updated++;
        }
    }
    console.log('updatedTasks', updated);
    await mongoose.disconnect();
}

run().catch((err) => {
    console.error(err);
    process.exit(1);
});