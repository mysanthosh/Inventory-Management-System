variable "aws_region" {
  type        = string
  default     = "us-east-1"
  description = "AWS region (AWS Academy Learner Lab uses us-east-1)"
}

variable "project_name" {
  type        = string
  default     = "ims-cloud"
  description = "Resource naming prefix"
}

variable "github_repo_url" {
  type        = string
  description = "Public GitHub HTTPS URL for the Inventory Management System repository"
}

variable "ec2_instance_type" {
  type        = string
  default     = "t3.small"
  description = "EC2 instance type for Auto Scaling nodes"
}

variable "ec2_key_name" {
  type        = string
  default     = "vockey"
  description = "Existing EC2 Key Pair name (vockey in AWS Academy)"
}

variable "iam_instance_profile_name" {
  type        = string
  default     = "LabInstanceProfile"
  description = "Existing IAM Instance Profile (LabInstanceProfile in AWS Academy)"
}

variable "db_password" {
  type        = string
  sensitive   = true
  description = "Master password for Amazon RDS PostgreSQL (avoid special URL chars like @ / #)"
}

variable "jwt_secret" {
  type        = string
  sensitive   = true
  description = "Secret key used to sign JWT tokens across all auto-scaled backend nodes"
}

variable "alert_email" {
  type        = string
  default     = ""
  description = "Optional email address to subscribe to Amazon SNS low-stock and waste alerts"
}
