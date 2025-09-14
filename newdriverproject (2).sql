-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Sep 14, 2025 at 04:25 PM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `newdriverproject`
--

-- --------------------------------------------------------

--
-- Table structure for table `availability`
--

CREATE TABLE `availability` (
  `id` int(11) NOT NULL,
  `teacher_id` int(11) DEFAULT NULL,
  `date` date NOT NULL,
  `start_time` time NOT NULL,
  `end_time` time NOT NULL,
  `description` text DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `blocks`
--

CREATE TABLE `blocks` (
  `id` int(11) NOT NULL,
  `date` date NOT NULL,
  `start_time` time NOT NULL,
  `end_time` time NOT NULL,
  `description` varchar(255) DEFAULT 'סגור',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `blocks`
--

INSERT INTO `blocks` (`id`, `date`, `start_time`, `end_time`, `description`, `created_at`) VALUES
(453, '2025-09-09', '19:00:00', '20:00:00', 'סגור', '2025-09-08 10:45:12'),
(483, '2025-09-18', '10:00:00', '11:00:00', 'סגור', '2025-09-14 12:10:40'),
(484, '2025-09-18', '11:00:00', '12:00:00', 'סגור', '2025-09-14 12:10:42'),
(485, '2025-09-18', '12:00:00', '13:00:00', 'סגור', '2025-09-14 12:10:42'),
(486, '2025-09-23', '08:00:00', '09:00:00', 'סגור', '2025-09-14 12:18:43'),
(487, '2025-09-23', '09:00:00', '10:00:00', 'סגור', '2025-09-14 12:18:43'),
(488, '2025-09-23', '10:00:00', '11:00:00', 'סגור', '2025-09-14 12:18:43'),
(489, '2025-09-23', '11:00:00', '12:00:00', 'סגור', '2025-09-14 12:18:43'),
(490, '2025-09-23', '12:00:00', '13:00:00', 'סגור', '2025-09-14 12:18:43'),
(491, '2025-09-23', '13:00:00', '14:00:00', 'סגור', '2025-09-14 12:18:43'),
(492, '2025-09-23', '14:00:00', '15:00:00', 'סגור', '2025-09-14 12:18:43'),
(493, '2025-09-23', '15:00:00', '16:00:00', 'סגור', '2025-09-14 12:18:43'),
(494, '2025-09-23', '16:00:00', '17:00:00', 'סגור', '2025-09-14 12:18:43'),
(495, '2025-09-23', '17:00:00', '18:00:00', 'סגור', '2025-09-14 12:18:43'),
(496, '2025-09-23', '18:00:00', '19:00:00', 'סגור', '2025-09-14 12:18:43'),
(497, '2025-09-23', '19:00:00', '20:00:00', 'סגור', '2025-09-14 12:18:43'),
(498, '2025-09-23', '20:00:00', '21:00:00', 'סגור', '2025-09-14 12:18:43');

-- --------------------------------------------------------

--
-- Table structure for table `feedback`
--

CREATE TABLE `feedback` (
  `id` int(11) NOT NULL,
  `user_id` int(11) NOT NULL,
  `message` text NOT NULL,
  `is_read` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `feedback`
--

INSERT INTO `feedback` (`id`, `user_id`, `message`, `is_read`, `created_at`) VALUES
(40, 212394381, 'jsdblasdb', 1, '2025-09-10 07:18:30'),
(41, 212394381, 'jkuik', 1, '2025-09-10 07:18:34');

-- --------------------------------------------------------

--
-- Table structure for table `invoices`
--

CREATE TABLE `invoices` (
  `id` int(11) NOT NULL,
  `invoice_number` varchar(40) NOT NULL,
  `user_id` bigint(20) NOT NULL,
  `lesson_id` int(11) DEFAULT NULL,
  `payment_id` int(11) DEFAULT NULL,
  `issue_date` date NOT NULL,
  `due_date` date DEFAULT NULL,
  `currency` varchar(8) NOT NULL DEFAULT 'ILS',
  `subtotal_minor` int(11) NOT NULL,
  `vat_rate` decimal(5,2) NOT NULL DEFAULT 0.00,
  `vat_minor` int(11) NOT NULL DEFAULT 0,
  `total_minor` int(11) NOT NULL,
  `status` enum('draft','issued','paid','void','refunded') NOT NULL DEFAULT 'issued',
  `notes` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `invoices`
--

INSERT INTO `invoices` (`id`, `invoice_number`, `user_id`, `lesson_id`, `payment_id`, `issue_date`, `due_date`, `currency`, `subtotal_minor`, `vat_rate`, `vat_minor`, `total_minor`, `status`, `notes`, `created_at`, `updated_at`) VALUES
(23, 'INV-2025-000001', 111111111, 114, 27, '2025-09-14', NULL, 'ILS', 8475, 18.00, 1525, 10000, 'paid', NULL, '2025-09-14 14:23:49', '2025-09-14 14:23:49');

-- --------------------------------------------------------

--
-- Table structure for table `invoice_items`
--

CREATE TABLE `invoice_items` (
  `id` int(11) NOT NULL,
  `invoice_id` int(11) NOT NULL,
  `description` varchar(255) NOT NULL,
  `qty` int(11) NOT NULL DEFAULT 1,
  `unit_price_minor` int(11) NOT NULL,
  `line_total_minor` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `invoice_items`
--

INSERT INTO `invoice_items` (`id`, `invoice_id`, `description`, `qty`, `unit_price_minor`, `line_total_minor`) VALUES
(23, 23, 'שיעור נהיגה (60 דק׳)', 1, 8475, 10000);

-- --------------------------------------------------------

--
-- Table structure for table `lessons`
--

CREATE TABLE `lessons` (
  `id` int(11) NOT NULL,
  `user_id` int(11) NOT NULL,
  `availability_id` int(11) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `status` enum('scheduled','cancelled_by_student','cancelled_by_teacher','completed') NOT NULL DEFAULT 'scheduled',
  `date` date DEFAULT NULL,
  `start_time` time DEFAULT NULL,
  `end_time` time DEFAULT NULL,
  `paid_status` enum('paid','unpaid') DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `lessons`
--

INSERT INTO `lessons` (`id`, `user_id`, `availability_id`, `created_at`, `status`, `date`, `start_time`, `end_time`, `paid_status`) VALUES
(48, 111111111, NULL, '2025-08-25 12:05:10', 'scheduled', '2025-08-25', '17:00:00', '18:00:00', 'paid'),
(58, 888888888, NULL, '2025-09-01 09:14:01', 'scheduled', '2025-09-03', '10:00:00', '11:00:00', NULL),
(59, 333333333, NULL, '2025-09-01 09:14:46', 'scheduled', '2025-09-01', '15:00:00', '16:00:00', NULL),
(62, 333333333, NULL, '2025-09-01 09:15:29', 'scheduled', '2025-09-03', '15:00:00', '16:00:00', NULL),
(78, 555555555, NULL, '2025-09-01 11:19:55', 'scheduled', '2025-09-03', '09:00:00', '10:00:00', NULL),
(83, 212394381, NULL, '2025-09-01 13:42:28', 'cancelled_by_teacher', '2025-09-17', '12:00:00', '13:00:00', NULL),
(84, 1000000000, NULL, '2025-09-02 09:42:38', 'scheduled', '2025-09-02', '14:00:00', '15:00:00', NULL),
(85, 1000000000, NULL, '2025-09-02 09:42:46', 'scheduled', '2025-09-03', '08:00:00', '09:00:00', NULL),
(86, 1000000000, NULL, '2025-09-02 09:42:49', 'scheduled', '2025-09-04', '08:00:00', '09:00:00', NULL),
(87, 888888888, NULL, '2025-09-02 09:52:09', 'scheduled', '2025-09-04', '10:00:00', '11:00:00', NULL),
(88, 888888888, NULL, '2025-09-02 09:52:15', 'scheduled', '2025-09-07', '12:00:00', '13:00:00', NULL),
(89, 888888888, NULL, '2025-09-02 09:52:20', 'scheduled', '2025-09-08', '10:00:00', '11:00:00', NULL),
(94, 111111111, NULL, '2025-09-02 11:16:25', 'scheduled', '2025-09-09', '08:00:00', '09:00:00', 'paid'),
(95, 212394381, NULL, '2025-09-04 19:05:38', 'cancelled_by_student', '2025-09-23', '18:00:00', '19:00:00', NULL),
(96, 333333333, NULL, '2025-09-04 19:46:57', 'scheduled', '2025-09-07', '11:00:00', '12:00:00', 'paid'),
(97, 333333333, NULL, '2025-09-04 19:47:00', 'scheduled', '2025-09-08', '11:00:00', '12:00:00', NULL),
(98, 333333333, NULL, '2025-09-04 19:47:03', 'scheduled', '2025-09-09', '12:00:00', '13:00:00', NULL),
(99, 333333333, NULL, '2025-09-04 19:47:06', 'cancelled_by_teacher', '2025-09-10', '10:00:00', '11:00:00', NULL),
(100, 333333333, NULL, '2025-09-04 19:47:09', 'scheduled', '2025-09-11', '09:00:00', '10:00:00', NULL),
(107, 555555555, NULL, '2025-09-04 20:07:08', 'scheduled', '2025-09-07', '14:00:00', '15:00:00', NULL),
(108, 555555555, NULL, '2025-09-04 20:07:11', 'scheduled', '2025-09-08', '13:00:00', '14:00:00', NULL),
(109, 555555555, NULL, '2025-09-04 20:07:14', 'scheduled', '2025-09-09', '10:00:00', '11:00:00', NULL),
(111, 555555555, NULL, '2025-09-04 20:07:20', 'scheduled', '2025-09-11', '08:00:00', '09:00:00', NULL),
(113, 555555555, NULL, '2025-09-04 20:07:31', 'scheduled', '2025-09-14', '09:00:00', '10:00:00', NULL),
(114, 111111111, NULL, '2025-09-08 09:06:23', 'scheduled', '2025-09-10', '13:00:00', '14:00:00', 'paid'),
(115, 111111111, NULL, '2025-09-08 09:06:27', 'scheduled', '2025-09-11', '12:00:00', '13:00:00', 'paid'),
(116, 209247501, NULL, '2025-09-10 07:12:42', 'cancelled_by_teacher', '2025-09-17', '08:00:00', '09:00:00', NULL),
(117, 209247501, NULL, '2025-09-10 07:12:48', 'cancelled_by_student', '2025-09-16', '09:00:00', '10:00:00', NULL),
(118, 212394381, NULL, '2025-09-10 07:30:20', 'scheduled', '2025-09-14', '11:00:00', '12:00:00', NULL),
(119, 212394381, NULL, '2025-09-10 07:30:26', 'scheduled', '2025-09-15', '10:00:00', '11:00:00', NULL),
(120, 212394381, NULL, '2025-09-10 07:30:37', 'scheduled', '2025-09-18', '09:00:00', '10:00:00', NULL),
(121, 212394381, NULL, '2025-09-14 09:53:58', 'scheduled', '2025-09-17', '10:00:00', '11:00:00', NULL),
(124, 212394381, NULL, '2025-09-14 11:34:36', 'scheduled', '2025-09-16', '10:00:00', '11:00:00', NULL),
(125, 212394381, NULL, '2025-09-14 11:35:51', 'scheduled', '2025-09-21', '09:00:00', '10:00:00', NULL),
(126, 111111111, NULL, '2025-09-14 13:56:14', 'scheduled', '2025-09-15', '09:00:00', '10:00:00', NULL),
(128, 111111111, NULL, '2025-09-14 13:56:23', 'scheduled', '2025-09-16', '11:00:00', '12:00:00', NULL),
(130, 111111111, NULL, '2025-09-14 13:57:08', 'scheduled', '2025-09-18', '13:00:00', '14:00:00', NULL),
(131, 111111111, NULL, '2025-09-14 13:57:43', 'scheduled', '2025-09-17', '11:00:00', '12:00:00', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `payments`
--

CREATE TABLE `payments` (
  `id` int(11) NOT NULL,
  `lesson_id` int(11) NOT NULL,
  `user_id` bigint(20) NOT NULL,
  `amount` decimal(10,2) NOT NULL DEFAULT 0.00,
  `amount_minor` int(11) NOT NULL,
  `currency` varchar(8) NOT NULL DEFAULT 'ILS',
  `paypal_order_id` varchar(64) DEFAULT NULL,
  `provider` enum('paypal','stripe') DEFAULT 'paypal',
  `provider_payment_id` varchar(128) DEFAULT NULL,
  `status` enum('created','pending','approved','succeeded','canceled','refunded') NOT NULL DEFAULT 'approved',
  `receipt_url` text DEFAULT NULL,
  `paid_at` timestamp NULL DEFAULT current_timestamp(),
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `payments`
--

INSERT INTO `payments` (`id`, `lesson_id`, `user_id`, `amount`, `amount_minor`, `currency`, `paypal_order_id`, `provider`, `provider_payment_id`, `status`, `receipt_url`, `paid_at`, `created_at`, `updated_at`) VALUES
(18, 102, 212394381, 100.00, 0, 'ILS', '46872007WD896934W', 'paypal', NULL, 'approved', NULL, '2025-09-08 10:09:14', '2025-09-08 10:09:14', '2025-09-08 10:09:14'),
(19, 96, 333333333, 100.00, 0, 'ILS', '6PM67983AU216463K', 'paypal', NULL, 'approved', NULL, '2025-09-14 10:42:55', '2025-09-14 10:42:55', '2025-09-14 10:42:55'),
(20, 115, 111111111, 100.00, 0, 'ILS', '3N1255798F0372623', 'paypal', NULL, 'approved', NULL, '2025-09-14 12:40:17', '2025-09-14 12:40:17', '2025-09-14 12:40:17'),
(22, 94, 111111111, 100.00, 0, 'ILS', '3SK68618NH0125318', 'paypal', NULL, 'approved', NULL, '2025-09-14 13:23:01', '2025-09-14 13:23:01', '2025-09-14 13:23:01'),
(27, 114, 111111111, 100.00, 0, 'ILS', '29A631050F706715S', 'paypal', NULL, 'approved', NULL, '2025-09-14 14:23:49', '2025-09-14 14:23:49', '2025-09-14 14:23:49');

-- --------------------------------------------------------

--
-- Table structure for table `teacher_blocks`
--

CREATE TABLE `teacher_blocks` (
  `id` int(11) NOT NULL,
  `teacher_id` int(11) DEFAULT 1,
  `date` date NOT NULL,
  `start_time` time DEFAULT NULL,
  `end_time` time DEFAULT NULL,
  `is_full_day` tinyint(1) DEFAULT 0,
  `reason` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `teacher_blocks`
--

INSERT INTO `teacher_blocks` (`id`, `teacher_id`, `date`, `start_time`, `end_time`, `is_full_day`, `reason`, `created_at`) VALUES
(3, 1, '2025-08-20', '12:00:00', '13:00:00', 0, NULL, '2025-08-10 15:38:00'),
(4, 1, '2025-08-20', '13:00:00', '14:00:00', 0, NULL, '2025-08-10 15:38:01'),
(7, 1, '2025-08-10', '10:00:00', '11:00:00', 0, NULL, '2025-08-10 16:12:39'),
(8, 1, '2025-08-21', '11:00:00', '12:00:00', 0, NULL, '2025-08-10 16:18:49'),
(9, 1, '2025-08-21', '12:00:00', '13:00:00', 0, NULL, '2025-08-10 16:18:50'),
(10, 1, '2025-08-21', '13:00:00', '14:00:00', 0, NULL, '2025-08-10 16:18:54'),
(11, 1, '2025-08-21', NULL, NULL, 1, NULL, '2025-08-10 16:19:48'),
(13, 1, '2025-08-10', '19:00:00', '20:00:00', 0, NULL, '2025-08-10 16:24:03'),
(14, 1, '2025-08-10', '11:00:00', '12:00:00', 0, NULL, '2025-08-10 16:37:39'),
(15, 1, '2025-08-10', '18:00:00', '19:00:00', 0, NULL, '2025-08-10 16:37:42'),
(17, 1, '2025-08-20', '11:00:00', '12:00:00', 0, NULL, '2025-08-10 16:37:55');

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `user_id` int(11) NOT NULL,
  `name` varchar(100) NOT NULL,
  `email` varchar(100) NOT NULL,
  `phone` varchar(20) DEFAULT NULL,
  `password` varchar(255) NOT NULL,
  `birth_date` date DEFAULT NULL,
  `address` varchar(255) DEFAULT NULL,
  `role` varchar(50) DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`user_id`, `name`, `email`, `phone`, `password`, `birth_date`, `address`, `role`, `active`) VALUES
(111111111, 'קרול', 'car@gmail.com', '0539482882', '$2b$10$rLlHtRn71Dm2U4rI.e.YHO2eCFSINuXWVGkcqmfljEYrE.y0RyNyG', '2025-08-25', 'השלום', 'student', 1),
(123456789, 'Admin', 'carolharish.ch@gmail.com', '0500000000', '$2b$10$m/jrC5UC3MIVe5kN1.esI.ZD3rBayso4VDyZ/SIIxZz6kGUBTL9ka', '1980-01-01', 'Admin HQ', 'admin', 1),
(209247501, 'מור תורגמן ', 'mor1990110@gmail.com', '0523738464', '$2b$10$I.JwDbZFXfu5Ud//TKdutufOQtsZSv8HIkFyjPs0b/0KMsjddW4Gm', '1999-06-04', 'פוריה עילית', 'student', 1),
(212394381, 'קרול חריש', 'carol@gmail.com', '0509474999', '$2b$10$IzJnj/fSzw/zk8p32aZaLupTJy.kXq0TzpH06sW97oGdIuAItVjti', '2025-08-03', 'hashalom', 'student', 1),
(333333333, 'חריש', 'harish@gmail.com', '0509283772', '$2b$10$400BsXR2XsuFu7YfsAs02eiTt0p0tKRXsGZLzL4TDwQFRCniO9Xyq', '2025-08-06', 'hajs', 'student', 1),
(555555555, 'נדין משיעל', 'nadin.misheal2005@gmail.com', '0533350750', '$2b$10$sIwown3TQVxrbWeW5wJvCOGfZSq6vgLk/uA8Y0zuBtwsKr7ZlhyzO', '2005-01-20', 'קדושי יאסי 53', 'student', 1),
(666666666, 'crocs', 'crocs@gmail.com', '0509474999', '$2b$10$rtd.ACcJeNNyZc2kG8.RbutQ8x9USRMZvuVe2NRP9f0nP8h7Z6bCK', '2025-09-14', 'jj', 'student', 0),
(888888888, 'mor', 'harishanabel29@gmail.com', '0503748371', '$2b$10$gTFaHd0V2o0OA8oBTRfmu.bnkAoju1GUdQnQDJ8iMQyxS4hNCF8SK', '2025-08-04', 'hah', 'student', 1);

--
-- Indexes for dumped tables
--

--
-- Indexes for table `availability`
--
ALTER TABLE `availability`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uniq_avl` (`teacher_id`,`date`,`start_time`,`end_time`);

--
-- Indexes for table `blocks`
--
ALTER TABLE `blocks`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uniq_block` (`date`,`start_time`),
  ADD UNIQUE KEY `u_date_start` (`date`,`start_time`);

--
-- Indexes for table `feedback`
--
ALTER TABLE `feedback`
  ADD PRIMARY KEY (`id`),
  ADD KEY `user_id` (`user_id`);

--
-- Indexes for table `invoices`
--
ALTER TABLE `invoices`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `invoice_number` (`invoice_number`),
  ADD KEY `idx_user` (`user_id`),
  ADD KEY `idx_payment` (`payment_id`),
  ADD KEY `idx_lesson` (`lesson_id`);

--
-- Indexes for table `invoice_items`
--
ALTER TABLE `invoice_items`
  ADD PRIMARY KEY (`id`),
  ADD KEY `invoice_id` (`invoice_id`);

--
-- Indexes for table `lessons`
--
ALTER TABLE `lessons`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uniq_lesson_slot` (`date`,`start_time`),
  ADD KEY `idx_user` (`user_id`),
  ADD KEY `idx_avl` (`availability_id`),
  ADD KEY `idx_status` (`status`);

--
-- Indexes for table `payments`
--
ALTER TABLE `payments`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uniq_payment_per_lesson` (`lesson_id`),
  ADD KEY `idx_user` (`user_id`);

--
-- Indexes for table `teacher_blocks`
--
ALTER TABLE `teacher_blocks`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`user_id`),
  ADD UNIQUE KEY `email` (`email`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `availability`
--
ALTER TABLE `availability`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=94;

--
-- AUTO_INCREMENT for table `blocks`
--
ALTER TABLE `blocks`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=499;

--
-- AUTO_INCREMENT for table `feedback`
--
ALTER TABLE `feedback`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=42;

--
-- AUTO_INCREMENT for table `invoices`
--
ALTER TABLE `invoices`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=24;

--
-- AUTO_INCREMENT for table `invoice_items`
--
ALTER TABLE `invoice_items`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=24;

--
-- AUTO_INCREMENT for table `lessons`
--
ALTER TABLE `lessons`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=132;

--
-- AUTO_INCREMENT for table `payments`
--
ALTER TABLE `payments`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=28;

--
-- AUTO_INCREMENT for table `teacher_blocks`
--
ALTER TABLE `teacher_blocks`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=30;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `user_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1000000001;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `availability`
--
ALTER TABLE `availability`
  ADD CONSTRAINT `availability_ibfk_1` FOREIGN KEY (`teacher_id`) REFERENCES `users` (`user_id`),
  ADD CONSTRAINT `availability_ibfk_2` FOREIGN KEY (`teacher_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE;

--
-- Constraints for table `feedback`
--
ALTER TABLE `feedback`
  ADD CONSTRAINT `feedback_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`);

--
-- Constraints for table `invoice_items`
--
ALTER TABLE `invoice_items`
  ADD CONSTRAINT `invoice_items_ibfk_1` FOREIGN KEY (`invoice_id`) REFERENCES `invoices` (`id`) ON DELETE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
