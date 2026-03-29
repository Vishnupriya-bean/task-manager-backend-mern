import Task from "../models/Task.js";
import User from "../models/User.js";



const getUsers = async (req, res) => {
  try {
    const users = await User.find({ role: "member" }).select("-password");

    //Add task count to each user
    const userWithTaskCount = await Promise.all(users.map(async (user) => {
      const pendingTasks = await Task.countDocuments({
        assignedTo: user._id,
        assigneeStatuses: { $elemMatch: { user: user._id, status: "Pending" } }
      });
      const inProgressTasks = await Task.countDocuments({
        assignedTo: user._id,
        assigneeStatuses: { $elemMatch: { user: user._id, status: "In Progress" } }
      });
      const completedTasks = await Task.countDocuments({
        assignedTo: user._id,
        assigneeStatuses: { $elemMatch: { user: user._id, status: "Completed" } }
      });

      return {
        ...user._doc, // Include all existing user data
        taskCount: {
          pending: pendingTasks,
          inProgress: inProgressTasks,
          completed: completedTasks
        }
      };
    }));

    res.json(userWithTaskCount);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};


const getUserById = async (req, res) => {
  try {
    console.log("getUserById called with id:", req.params.id);
    const user = await User.findById(req.params.id).select("-password");

    if (!user) {
      return res.status(404).json({ message: "User not found", error: error.message });
    }
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

const deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    await user.remove();
    res.json({ message: "User deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Server Error", Error: error })
  }
}

const getTeamMembersStats = async (req, res) => {
  try {
    console.log("📊 getTeamMembersStats called - START");

    // Step 1: Find users
    console.log("Step 1: Fetching all members...");
    const users = await User.find({ role: "member" }).lean();
    console.log(`Found ${users.length} team members`);

    // Step 2: If no users, return empty
    if (users.length === 0) {
      console.log("No team members found, returning empty array");
      return res.json([]);
    }

    // Step 3: Build result
    console.log("Step 2: Processing each user...");
    const result = [];

    for (let i = 0; i < users.length; i++) {
      const user = users[i];
      console.log(`\n  User ${i + 1}/${users.length}: ${user.name} (${user._id})`);

      try {
        // Get tasks for this user
        const tasks = await Task.find({ assignedTo: user._id }).lean();
        console.log(`    Found ${tasks.length} tasks`);

        let pending = 0, inProgress = 0, completed = 0;

        // Count statuses
        for (let j = 0; j < tasks.length; j++) {
          const task = tasks[j];
          let userStatus = "Pending";

          if (task.assigneeStatuses && Array.isArray(task.assigneeStatuses) && task.assigneeStatuses.length > 0) {
            const found = task.assigneeStatuses.find(as =>
              as && as.user && as.user.toString() === user._id.toString()
            );
            if (found && found.status) {
              userStatus = found.status;
            }
          }

          if (userStatus === "Pending") pending++;
          else if (userStatus === "In Progress") inProgress++;
          else if (userStatus === "Completed") completed++;
        }

        result.push({
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          profileImageurl: user.profileImageurl,
          stats: { pending, inProgress, completed }
        });

        console.log(`    ✓ Stats: P=${pending}, IP=${inProgress}, C=${completed}`);
      } catch (userErr) {
        console.error(`    ❌ Error for user ${user._id}:`, userErr.message);
      }
    }

    console.log(`\n✓ getTeamMembersStats complete - returning ${result.length} users\n`);
    res.json(result);

  } catch (err) {
    console.error("❌ ERROR in getTeamMembersStats:", err.message);
    console.error("Stack:", err.stack);
    res.status(500).json({
      message: "Error fetching team stats",
      error: err.message,
      stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });
  }
};

export {
  getUsers,
  getUserById,
  deleteUser,
  getTeamMembersStats
};
