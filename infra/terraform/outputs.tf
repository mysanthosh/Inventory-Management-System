output "cloudfront_https_url" {
  description = "Live HTTPS URL via Amazon CloudFront Global CDN"
  value       = "https://${aws_cloudfront_distribution.cdn.domain_name}"
}

output "alb_url" {
  description = "Live public HTTP URL of the Application Load Balancer"
  value       = "http://${aws_lb.app_alb.dns_name}"
}

output "dynamodb_table_name" {
  description = "Amazon DynamoDB NoSQL Audit Table"
  value       = aws_dynamodb_table.audit_events.name
}

output "sqs_queue_url" {
  description = "Amazon SQS Queue URL (with Dead-Letter Queue)"
  value       = aws_sqs_queue.events_queue.url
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
