-- Trippism: delete ALL registered accounts so everyone signs up again from scratch.
-- Run in phpMyAdmin (SQL tab) or:  mysql -u root trippism_db < reset_users.sql
USE `trippism_db`;
TRUNCATE TABLE `users`;
-- If you also created an OTP table for email verification, clear it too (ignore the error if it doesn't exist):
-- TRUNCATE TABLE `email_otps`;
