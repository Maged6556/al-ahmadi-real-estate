-- Add passwordChangedAt column to User table
ALTER TABLE "User" ADD COLUMN "passwordChangedAt" TIMESTAMP(3);