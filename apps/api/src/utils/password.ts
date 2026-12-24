import argon2 from "argon2";

// Hash a password
export const hashPassword = async (password: string): Promise<string> => {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
};

// Verify a password
export const verifyPassword = async (
  hashedPassword: string,
  password: string,
): Promise<boolean> => {    
  return argon2.verify(hashedPassword, password);
};