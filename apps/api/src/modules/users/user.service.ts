import {
  findAllUsers,
  findUserById,
  findUserByEmail,
} from "./user.repository.js";

// Get all users
export const getAllUsers = async () => {
  return findAllUsers();
};

// Get a user by ID
export const getUserById = async (id: string) => {
  return findUserById(id);
};

// Get a user by email
export const getUserByEmail = async (email: string) => {
  return findUserByEmail(email);
};