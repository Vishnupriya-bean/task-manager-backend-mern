import Task from "../models/Task.js";

//@desc  Get All tasks
//@route GET /api/tasks
//@access Private
const getTasks = async (req, res) => {
  try {
    const { status } = req.query;
    let filter = {};

    if (status) {
      filter.status = status;
    }

    let tasks;
    if (req.user.role === "admin") {
      tasks = await Task.find(filter).populate(
        "assignedTo",
        "name email profileImageUrl"
      );
    } else {
      // For users, find tasks assigned to them, and filter by their status if status query is provided
      let userFilter = { assignedTo: req.user._id };
      if (status) {
        userFilter.assigneeStatuses = { $elemMatch: { user: req.user._id, status: status } };
      }
      tasks = await Task.find(userFilter).populate(
        "assignedTo",
        "name email profileImageUrl"
      );
    }

    // Add completed todoChecklist count and userStatus to each task
    tasks = await Promise.all(
      tasks.map(async (task) => {
        const completedCount = task.todoChecklist.filter(
          (item) => item.completed
        ).length;
        const userStatus = req.user.role === "admin" ? task.status : (task.assigneeStatuses.find(as => as.user.toString() === req.user._id.toString())?.status || 'Pending');
        return { ...task._doc, completedTodoCount: completedCount, userStatus };
      })
    );

    // Status summary count
    let statusSummaryFilter = req.user.role === "admin" ? {} : { assignedTo: req.user._id };

    const allTasks = await Task.countDocuments(statusSummaryFilter);

    let pendingTasks, inProgressTasks, completedTasks;
    if (req.user.role === "admin") {
      pendingTasks = await Task.countDocuments({ ...statusSummaryFilter, status: "Pending" });
      inProgressTasks = await Task.countDocuments({ ...statusSummaryFilter, status: "In Progress" });
      completedTasks = await Task.countDocuments({ ...statusSummaryFilter, status: "Completed" });
    } else {
      pendingTasks = await Task.countDocuments({
        ...statusSummaryFilter,
        assigneeStatuses: { $elemMatch: { user: req.user._id, status: "Pending" } }
      });
      inProgressTasks = await Task.countDocuments({
        ...statusSummaryFilter,
        assigneeStatuses: { $elemMatch: { user: req.user._id, status: "In Progress" } }
      });
      completedTasks = await Task.countDocuments({
        ...statusSummaryFilter,
        assigneeStatuses: { $elemMatch: { user: req.user._id, status: "Completed" } }
      });
    }

    res.json({
      tasks,
      statusSummary: {
        all: allTasks,
        pendingTasks,
        inProgressTasks,
        completedTasks,
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

//@desc  Get task by ID
//@route GET /api/tasks/:id
//@access Private
const getTaskById = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id).populate(
      "assignedTo",
      "name email profileImageUrl"
    );
    if (!task) return res.status(404).json({ message: "Task not found" });

    // Add userStatus for the requesting user
    const userStatus = task.assigneeStatuses.find(as => as.user.toString() === req.user._id.toString())?.status || 'Pending';
    const taskWithUserStatus = { ...task._doc, userStatus };

    res.json(taskWithUserStatus);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

//@desc  Create a Task
//@route POST /api/tasks
//@access Private
const createTask = async (req, res) => {
  try {
    const {
      title,
      description,
      priority,
      dueDate,
      assignedTo,
      attachments,
      todoChecklist,
    } = req.body;

    if (!Array.isArray(assignedTo)) {
      return res.status(400).json({ message: "assignedTo must be an array" });
    }

    const task = await Task.create({
      title,
      description,
      priority,
      dueDate,
      assignedTo,
      attachments,
      todoChecklist,
      createdBy: req.user?._id,
      assigneeStatuses: assignedTo.map(userId => ({ user: userId, status: 'Pending' })),
    });

    const userStatus = task.assigneeStatuses.find(as => as.user.toString() === req.user._id.toString())?.status || 'Pending';
    const taskWithUserStatus = { ...task._doc, userStatus };

    res.status(201).json({ message: "Task created successfully", task: taskWithUserStatus });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

//@desc Update task details
//@route PUT /api/tasks/:id
//@access Private
const updateTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });

    task.title = req.body.title || task.title;
    task.description = req.body.description || task.description;
    task.priority = req.body.priority || task.priority;
    task.dueDate = req.body.dueDate || task.dueDate;
    task.todoChecklist = req.body.todoChecklist || task.todoChecklist;
    task.attachments = req.body.attachments || task.attachments;

    if (req.body.assignedTo) {
      if (!Array.isArray(req.body.assignedTo)) {
        return res
          .status(400)
          .json({ message: "assignedTo must be an array of user IDs" });
      }
      task.assignedTo = req.body.assignedTo;
    }

    const savedTask = await task.save();
    const userStatus = savedTask.assigneeStatuses.find(as => as.user.toString() === req.user._id.toString())?.status || 'Pending';
    const taskWithUserStatus = { ...savedTask._doc, userStatus };
    res.json({ message: "Task updated Successfully", task: taskWithUserStatus });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

const deleteTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);

    if (!task) return res.status(404).json({ message: "Task not found" });

    await task.deleteOne();
    res.json({ message: "Task deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

const updateTaskStatus = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);

    if (!task) return res.status(404).json({ message: "Task not found" });

    const isAssigned = task.assignedTo.some(
      (userId) => userId.toString() === req.user._id.toString()
    );

    if (!isAssigned && req.user.role !== "admin") {
      return res.status(403).json({ message: "Not authorized" });
    }

    const newStatus = req.body.status || 'Pending';

    console.log("Current User:", req.user._id.toString());
    console.log("All statuses before update:", task.assigneeStatuses.map(as => ({ user: as.user.toString(), status: as.status })));

    const index = task.assigneeStatuses.findIndex(
      (as) => as.user.toString().trim() === req.user._id.toString().trim()
    );

    if (index !== -1) {
      task.assigneeStatuses[index].status = newStatus;
      if (newStatus === 'Completed') {
        task.assigneeStatuses[index].completedAt = new Date();
      }
    } else {
      console.log("⚠️ User not found in assigneeStatuses, not updating");
    }

    // Update global status: if all assignees completed, set to Completed
    const allCompleted = task.assigneeStatuses.every(as => as.status === 'Completed');
    task.status = allCompleted ? 'Completed' : (task.assigneeStatuses.some(as => as.status === 'In Progress') ? 'In Progress' : 'Pending');

    await task.save();
    const userStatus = task.assigneeStatuses.find(as => as.user.toString() === req.user._id.toString())?.status || 'Pending';
    const taskWithUserStatus = { ...task._doc, userStatus };
    res.json({ message: "Task status updated", task: taskWithUserStatus });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

const updateTaskChecklist = async (req, res) => {
  try {
    const { todoChecklist } = req.body;
    const task = await Task.findById(req.params.id);

    if (!task) return res.status(404).json({ message: "Task not found" });

    if (!task.assignedTo.includes(req.user._id) && req.user.role !== "admin") {
      return res
        .status(403)
        .json({ message: "Not authorized to update checklist" });
    }

    task.todoChecklist = todoChecklist; // Replace with updated checklist

    // Auto-update progress based on checklist completion
    const completedCount = task.todoChecklist.filter(
      (item) => item.completed
    ).length;
    const totalItems = task.todoChecklist.length;
    task.progress =
      totalItems > 0
        ? Math.round((completedCount / totalItems) * 100)
        : 0;

    // Update global task status based on all assignee statuses
    const everyoneCompleted = task.assigneeStatuses.every((as) => as.status === 'Completed');
    const anyInProgress = task.assigneeStatuses.some((as) => as.status === 'In Progress');
    task.status = everyoneCompleted ? 'Completed' : anyInProgress ? 'In Progress' : 'Pending';

    const updatedTask = await task.save();
    const userStatus = task.assigneeStatuses.find(
      (as) => as.user.toString() === req.user._id.toString()
    )?.status || 'Pending';

    const populatedTask = await Task.findById(req.params.id).populate(
      "assignedTo",
      "name email profileImageUrl"
    );

    res.json({ message: "Task checklist updated", task: { ...populatedTask._doc, userStatus } });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

const getDashboardData = async (req, res) => {
  try {
    // Fetch statistics
    const totalTasks = await Task.countDocuments();
    const pendingTasks = await Task.countDocuments({ status: "Pending" });
    const completedTasks = await Task.countDocuments({ status: "Completed" });
    const overdueTasks = await Task.countDocuments({
      status: { $ne: "Completed" },
      dueDate: { $lt: new Date() },
    });

    // Ensure all possible statuses are included
    const taskStatuses = ["Pending", "In Progress", "Completed"];
    const taskDistributionRaw = await Task.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
        },
      },
    ]);

    const taskDistribution = taskStatuses.reduce((acc, status) => {
      const formattedKey = status.replace(/\s+/g, "");
      acc[formattedKey] =
        taskDistributionRaw.find((item) => item._id === status)?.count || 0;
      return acc;
    }, {});
    taskDistribution["All"] = totalTasks;

    // Ensure all priority levels are included
    const taskPriorities = ["Low", "Medium", "High"];
    const taskPriorityLevelRaw = await Task.aggregate([
      {
        $group: {
          _id: "$priority",
          count: { $sum: 1 },
        },
      },
    ]);

    const taskPriorityLevels = taskPriorities.reduce((acc, priority) => {
      acc[priority] =
        taskPriorityLevelRaw.find((item) => item._id === priority)?.count || 0;
      return acc;
    }, {});

    // Fetch recent 10 tasks
    const recentTasks = await Task.find()
      .sort({ createdAt: -1 })
      .limit(10)
      .select("title status priority dueDate createdAt");

    res.status(200).json({
      statistics: {
        totalTasks,
        pendingTasks,
        completedTasks,
        overdueTasks,
      },
      charts: {
        taskDistribution,
        taskPriorityLevels,
      },
      recentTasks,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

const getUserDashboardData = async (req, res) => {
  try {
    const userId = req.user._id;

    // Fetch statistics for user-specific tasks
    const totalTasks = await Task.countDocuments({ assignedTo: userId });
    const pendingTasks = await Task.countDocuments({
      assignedTo: userId,
      assigneeStatuses: { $elemMatch: { user: userId, status: "Pending" } }
    });
    const completedTasks = await Task.countDocuments({
      assignedTo: userId,
      assigneeStatuses: { $elemMatch: { user: userId, status: "Completed" } }
    });
    const overdueTasks = await Task.countDocuments({
      assignedTo: userId,
      assigneeStatuses: { $elemMatch: { user: userId, status: { $ne: "Completed" } } },
      dueDate: { $lt: new Date() },
    });

    // Task distribution by status
    const taskStatuses = ["Pending", "In Progress", "Completed"];
    const taskDistributionRaw = await Task.aggregate([
      { $match: { assignedTo: userId } },
      { $unwind: "$assigneeStatuses" },
      { $match: { "assigneeStatuses.user": userId } },
      { $group: { _id: "$assigneeStatuses.status", count: { $sum: 1 } } },
    ]);

    const taskDistribution = taskStatuses.reduce((acc, status) => {
      const formattedKey = status.replace(/\s+/g, "");
      acc[formattedKey] =
        taskDistributionRaw.find((item) => item._id === status)?.count || 0;
      return acc;
    }, {});
    taskDistribution["All"] = totalTasks;

    // Task distribution by priority
    const taskPriorities = ["Low", "Medium", "High"];
    const taskPriorityLevelRaw = await Task.aggregate([
      { $match: { assignedTo: userId } },
      { $group: { _id: "$priority", count: { $sum: 1 } } },
    ]);

    const taskPriorityLevels = taskPriorities.reduce((acc, priority) => {
      acc[priority] =
        taskPriorityLevelRaw.find((item) => item._id === priority)?.count || 0;
      return acc;
    }, {});

    // Fetch recent 10 tasks for the logged-in user
    const recentTasks = await Task.find({ assignedTo: userId })
      .sort({ createdAt: -1 })
      .limit(10)
      .select("title status priority dueDate createdAt assigneeStatuses");

    // Add user-specific status to each task
    recentTasks.forEach(task => {
      const userStatus = task.assigneeStatuses.find(as => as.user.toString() === userId.toString());
      task._doc.userStatus = userStatus ? userStatus.status : 'Pending';
    });

    res.status(200).json({
      statistics: {
        totalTasks,
        pendingTasks,
        completedTasks,
        overdueTasks,
      },
      charts: {
        taskDistribution,
        taskPriorityLevels,
      },
      recentTasks,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

const getUserTaskStatusDebug = async (req, res) => {
  try {
    const userId = req.user._id;
    const tasks = await Task.find({ assignedTo: userId }).populate(
      "assignedTo",
      "name email profileImageUrl"
    );

    const debugTasks = tasks.map((task) => {
      const userStatus = task.assigneeStatuses.find(
        (as) => as.user.toString() === userId.toString()
      )?.status || 'Pending';
      return {
        id: task._id,
        title: task.title,
        globalStatus: task.status,
        userStatus,
        assigneeStatuses: task.assigneeStatuses.map((as) => ({
          user: as.user.toString(),
          status: as.status,
        })),
      };
    });

    res.status(200).json({ debugTasks });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export {
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
  updateTaskStatus,
  updateTaskChecklist,
  getDashboardData,
  getUserDashboardData,
  getUserTaskStatusDebug,
};
