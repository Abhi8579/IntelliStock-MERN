import cron from 'node-cron';
import { InventoryBatch, Task } from '../models/index.js';
import { createNotification, notifyRolesAndWarehouse } from '../services/notificationService.js';
import { ROLES, TASK_STATUS } from '../utils/constants.js';

export const startScheduledJobs = () => {
  // Run every hour to flag overdue tasks and expiring inventory batches
  cron.schedule('0 * * * *', async () => {
    try {
      const now = new Date();
      const overdueTasks = await Task.find({
        deadline: { $lt: now },
        status: { $ne: TASK_STATUS.VERIFIED_COMPLETED },
      }).limit(25);

      for (const task of overdueTasks) {
        await createNotification({
          recipient: task.assignedTo,
          category: 'task',
          severity: 'warning',
          title: `Overdue Task: ${task.taskCode}`,
          message: `Task "${task.title}" has passed its deadline.`,
          link: '/employee/tasks',
          relatedModel: 'Task',
          relatedId: task._id,
        });
      }

      const soon = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
      const expiring = await InventoryBatch.find({
        quantity: { $gt: 0 },
        expiryDate: { $ne: null, $lte: soon },
        status: 'active',
      }).populate('product', 'name sku');

      for (const batch of expiring) {
        batch.status = batch.expiryDate < now ? 'expired' : 'near_expiry';
        await batch.save();
        await notifyRolesAndWarehouse({
          roles: [ROLES.ADMIN, ROLES.MANAGER],
          warehouseId: batch.warehouse,
          category: 'inventory',
          severity: 'warning',
          title: `Batch Expiry Alert: ${batch.product?.name || 'Product'}`,
          message: `Batch ${batch.batchNumber} (${batch.quantity} units) is ${batch.status.replace('_', ' ')}.`,
          link: '/manager/inventory',
        });
      }
    } catch (err) {
      console.error('[Cron Error]', err.message);
    }
  });
};
