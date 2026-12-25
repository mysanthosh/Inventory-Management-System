output "alb_url" {
  description = "Live public URL of the load-balanced Inventory Management System"
  value       = "http://${aws_lb.app_alb.dns_name}"
}

output "health_check_url" {
  description = "Live /health endpoint showing EC2 node ID, AZ, RDS latency, and AWS services"
  value       = "http://${aws_lb.app_alb.dns_name}/health"
}

output "rds_endpoint" {
  description = "Private Amazon RDS PostgreSQL endpoint"
  value       = aws_db_instance.postgres.address
}

output "s3_reports_bucket" {
  description = "Private Amazon S3 bucket for exported PDF/Excel reports"
  value       = aws_s3_bucket.reports.bucket
}

output "sns_topic_arn" {
  description = "Amazon SNS topic ARN for low-stock and waste alerts"
  value       = aws_sns_topic.inventory_alerts.arn
}
