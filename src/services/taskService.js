import { db, auth, handleFirestoreError, OperationType } from '../firebase/config';
import { 
  collection, 
  doc, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  getDocs, 
  getDoc, 
  query, 
  where, 
  serverTimestamp 
} from 'firebase/firestore';

/**
 * Service to manage tasks CRUD operations in firestore.
 * All operations filter/secure data based on the logged-in user's uid.
 */

/**
 * Creates a new task for the logged-in user.
 * @param {Object} taskData - The fields of the task to add
 * @param {string} taskData.title - The title of the task
 * @param {string} [taskData.description] - Detailed description of the task
 * @param {boolean} [taskData.completed] - Completion state
 * @param {string} [taskData.dueDate] - Optional target due date (YYYY-MM-DD)
 * @returns {Promise<Object>} The created task object
 */
export async function addTask(taskData) {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('User must be logged in to add a task.');
  }

  const tasksCollectionRef = collection(db, 'tasks');
  const taskDocRef = doc(tasksCollectionRef); // Auto-generate standard unique ID
  const taskId = taskDocRef.id;

  const newTask = {
    id: taskId,
    title: taskData.title,
    description: taskData.description || null,
    completed: taskData.completed ?? false,
    dueDate: taskData.dueDate || null,
    userId: currentUser.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  try {
    await setDoc(taskDocRef, newTask);
    return {
      ...newTask,
      createdAt: new Date(),
      updatedAt: new Date()
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `tasks/${taskId}`);
  }
}

/**
 * Updates an existing task belonging to the logged-in user.
 * @param {string} taskId - The ID of the task to update
 * @param {Object} taskData - Fields to update (title, description, completed, dueDate)
 * @returns {Promise<void>}
 */
export async function updateTask(taskId, taskData) {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('User must be logged in to update a task.');
  }

  const taskDocRef = doc(db, 'tasks', taskId);
  
  // Prepare updates and make sure we update the updatedAt timestamp
  const updates = {
    ...taskData,
    updatedAt: serverTimestamp()
  };

  try {
    await updateDoc(taskDocRef, updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tasks/${taskId}`);
  }
}

/**
 * Deletes a task belonging to the logged-in user.
 * @param {string} taskId - The ID of the task to delete
 * @returns {Promise<void>}
 */
export async function deleteTask(taskId) {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('User must be logged in to delete a task.');
  }

  const taskDocRef = doc(db, 'tasks', taskId);

  try {
    await deleteDoc(taskDocRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `tasks/${taskId}`);
  }
}

/**
 * Retrieves all tasks for the logged-in user.
 * @returns {Promise<Array<Object>>} List of tasks
 */
export async function getTasks() {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('User must be logged in to fetch tasks.');
  }

  const tasksCollectionRef = collection(db, 'tasks');
  const userTasksQuery = query(
    tasksCollectionRef, 
    where('userId', '==', currentUser.uid)
  );

  try {
    const querySnapshot = await getDocs(userTasksQuery);
    const tasks = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      tasks.push({
        ...data,
        // Convert firebase timestamps to standard Date objects if they exist
        createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : data.createdAt,
        updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() : data.updatedAt
      });
    });
    return tasks;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'tasks');
  }
}

/**
 * Retrieves a single task by ID if it belongs to the logged-in user.
 * @param {string} taskId - The ID of the task
 * @returns {Promise<Object>} The task data
 */
export async function getTaskById(taskId) {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('User must be logged in to fetch a task.');
  }

  const taskDocRef = doc(db, 'tasks', taskId);

  try {
    const docSnapshot = await getDoc(taskDocRef);
    if (!docSnapshot.exists()) {
      throw new Error('Task not found.');
    }

    const data = docSnapshot.data();
    if (data.userId !== currentUser.uid) {
      throw new Error('Unauthorized: This task does not belong to the logged-in user.');
    }

    return {
      ...data,
      createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : data.createdAt,
      updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() : data.updatedAt
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `tasks/${taskId}`);
  }
}
