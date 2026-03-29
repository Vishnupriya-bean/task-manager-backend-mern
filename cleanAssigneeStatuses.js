import 'dotenv/config';
import mongoose from 'mongoose';
import Task from './models/Task.js';

async function cleanAssigneeStatuses() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB');

        const tasks = await Task.find({});
        let cleanedCount = 0;

        for (const task of tasks) {
            const uniqueStatuses = [];
            const seenUsers = new Set();

            for (const status of task.assigneeStatuses) {
                const userId = status.user.toString();
                if (!seenUsers.has(userId)) {
                    seenUsers.add(userId);
                    uniqueStatuses.push(status);
                }
            }

            if (uniqueStatuses.length !== task.assigneeStatuses.length) {
                console.log(`Task ${task._id}: Removed ${task.assigneeStatuses.length - uniqueStatuses.length} duplicates`);
                task.assigneeStatuses = uniqueStatuses;
                await task.save();
                cleanedCount++;
            }
        }

        console.log(`Cleaned ${cleanedCount} tasks`);
        mongoose.disconnect();
    } catch (error) {
        console.error('Error:', error);
    }
}

cleanAssigneeStatuses();