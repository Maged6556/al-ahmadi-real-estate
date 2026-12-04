# Wazuh Security Integration for al-ahmadi-real-estate

This directory contains the complete Wazuh security monitoring setup for the al-ahmadi-real-estate application stack.

## Architecture Overview

```
┌─────────────────┐     ┌──────────────────┐     ┌──────────────────┐
│   Application   │     │     Wazuh        │     │   Wazuh          │
│   Servers       │────▶│     Manager      │◀───▶│   Indexer        │
│   (API + Web)   │     │   (Analysis)     │     │   (OpenSearch)   │
└─────────────────┘     └──────────────────┘     └──────────────────┘
        │                       │                        │
        │                       ▼                        │
        │              ┌──────────────────┐              │
        └─────────────▶│  Wazuh Dashboard │◀─────────────┘
                       │  (Visualization) │
                       └──────────────────┘
```

## Components

### 1. Wazuh Manager (`docker-compose.wazuh.yml`)
Central analysis engine that:
- Receives logs from agents/Filebeat
- Applies custom rules for threat detection
- Generates alerts and incidents
- Provides REST API for integration

### 2. Wazuh Indexer (OpenSearch)
Stores and indexes all security events:
- Alerts and logs
- Enables fast querying and dashboards
- Supports multi-tenancy

### 3. Wazuh Dashboard (OpenSearch Dashboards)
Web UI for:
- Alert visualization and investigation
- Custom dashboards for al-ahmadi
- Rule management
- Incident response

### 4. Filebeat (Log Shipper)
Forwards logs from:
- API application (`/var/log/api/*.log`)
- Web application (`/var/log/web/*.log`)
- Nginx access/error logs
- System auth logs
- Docker container logs

### 5. Wazuh Agent (Optional, for host monitoring)
Monitors:
- File integrity (FIM) on application code
- Rootkit detection
- System configuration changes
- Process and port anomalies

## Custom Rules (`wazuh/rules/al-ahmadi-rules.xml`)

| Rule ID | Severity | Description |
|---------|----------|-------------|
| 100001 | 10 | SQLi/XSS in API parameters |
| 100002 | 12 | Path traversal in media uploads |
| 100003 | 10 | Brute force on auth endpoints |
| 100004 | 8 | Account enumeration |
| 100005 | 10 | Executable file upload attempts |
| 100006 | 8 | CSRF validation failures |
| 100007 | 10 | AdSense OAuth abuse |
| 100008 | 8 | Rate limit bypass/DoS |
| 100009 | 12 | Unauthorized admin access |
| 100010 | 10 | JWT token anomalies |
| 100011 | 8 | Large request bodies |
| 100012 | 6 | Excessive CSP reports |
| 100013 | 8 | Cloudinary webhook spoofing |

### Correlation Rules
| Rule ID | Severity | Description |
|---------|----------|-------------|
| 100100 | 14 | Auth failures + web attacks from same IP |
| 100101 | 15 | Admin access after successful brute force |
| 100102 | 12 | Media upload after auth compromise |

## Custom Decoders (`wazuh/decoders/al-ahmadi-decoders.xml`)

Parses structured JSON logs from:
- API application (al-ahmadi-api)
- Web application (al-ahmadi-web)
- Nginx access/error logs
- System auth logs (SSH, sudo)

## Deployment

### Prerequisites
- Docker 24+ and Docker Compose 2+
- 4GB+ RAM for Wazuh stack
- 20GB+ disk space for logs/indexer
- Open ports: 1514, 1515, 514/udp, 55000, 5601, 9200

### Quick Start

```bash
# 1. Set required secrets
export WAZUH_API_PASSWORD="your-secure-password"
export WAZUH_INDEXER_PASSWORD="your-secure-password"

# 2. Deploy stack
docker-compose -f docker-compose.wazuh.yml up -d

# 3. Verify services
docker-compose -f docker-compose.wazuh.yml ps

# 4. Access Dashboard
# https://your-server:5601
# User: admin / Password: WAZUH_API_PASSWORD
```

### Production Deployment

1. **Generate SSL certificates** for all components
2. **Configure persistent volumes** on fast storage
3. **Set up indexer clustering** for HA
4. **Configure backup** for indexer data
5. **Set up log rotation** for Filebeat
6. **Configure alerting** (email, Slack, PagerDuty)

### Agent Deployment (Application Servers)

```bash
# On each application server
curl -sO https://packages.wazuh.com/4.x/wazuh-agent_4.9.0-1_amd64.deb
sudo dpkg -i wazuh-agent_4.9.0-1_amd64.deb

# Configure agent
sudo sed -i 's/<address>.*<\/address>/<address>wazuh-manager<\/address>/' /var/ossec/etc/ossec.conf
sudo systemctl enable wazuh-agent
sudo systemctl start wazuh-agent

# Register with manager
sudo /var/ossec/bin/agent-auth -m wazuh-manager
```

## GitHub Actions Integration (`.github/workflows/wazuh-security.yml`)

Runs on every push/PR:
1. **Wazuh SAST** - Validates custom rules, runs ESLint, npm audit
2. **Container Scan** - Trivy vulnerability scanning
3. **Dependency Scan** - OWASP Dependency Check
4. **Security Gate** - Fails build on critical findings
5. **Notifications** - Slack/GitHub issues on failure

### Required Secrets
| Secret | Description |
|--------|-------------|
| `WAZUH_MANAGER_URL` | Wazuh Manager API URL (e.g., https://wazuh.example.com:55000) |
| `WAZUH_API_USER` | API username (default: wazuh) |
| `WAZUH_API_PASSWORD` | API password |
| `WAZUH_INDEXER_PASSWORD` | OpenSearch admin password |
| `SLACK_WEBHOOK_URL` | Optional: Slack notifications |

## Log Format Requirements

Applications must log structured JSON with these fields:

```json
{
  "level": "info|warn|error",
  "event": "event_name",
  "timestamp": "2026-01-15T10:30:00.000Z",
  "ip": "192.168.1.1",
  "user_id": "user-uuid",
  "url": "/api/auth/login",
  "method": "POST",
  "statusCode": 200,
  "userAgent": "Mozilla/5.0...",
  "requestId": "req-uuid",
  "errorName": "AppError",
  "errorMessage": "Invalid credentials"
}
```

## Alert Response Playbooks

### Brute Force (Rule 100003)
1. Block source IP at firewall/WAF
2. Review affected accounts
3. Force password reset for targeted accounts
4. Enable MFA if not already

### Path Traversal (Rule 100002)
1. Block source IP immediately
2. Review uploaded files
3. Check for successful exploitation
4. Rotate Cloudinary credentials if compromised

### Admin Access Anomaly (Rule 100009)
1. Verify with admin team
2. Check for session hijacking
3. Review audit logs
4. Force re-authentication

### Correlated Attack (Rule 100101)
1. **CRITICAL** - Immediate response required
2. Isolate affected systems
3. Full forensic investigation
4. Notify security team and management
5. Rotate all credentials

## Maintenance

### Daily
- Review new alerts in dashboard
- Check agent connectivity
- Verify indexer health

### Weekly
- Update Wazuh rules/signatures
- Review rule tuning
- Check disk space

### Monthly
- Update Wazuh components
- Review and update custom rules
- Test incident response procedures
- Backup indexer data

## Troubleshooting

### Agent not connecting
```bash
# Check agent status
/var/ossec/bin/wazuh-control status

# Check connection
/var/ossec/bin/agent-auth -m wazuh-manager -v

# View logs
tail -f /var/ossec/logs/ossec.log
```

### Indexer out of disk
```bash
# Check disk usage
curl -k -u admin:password https://indexer:9200/_cat/indices?v

# Delete old indices
curl -k -X DELETE -u admin:password https://indexer:9200/.wazuh-alerts-3m-ago
```

### High false positive rate
1. Identify noisy rules in dashboard
2. Adjust rule thresholds in `al-ahmadi-rules.xml`
3. Add exceptions to decoders if needed
4. Test with `wazuh-logtest`

## Resources

- [Wazuh Documentation](https://documentation.wazuh.com/)
- [OpenSearch Documentation](https://opensearch.org/docs/)
- [MITRE ATT&CK Mapping](https://attack.mitre.org/)
- [Custom Rules Guide](https://documentation.wazuh.com/current/user-manual/ruleset/custom-rules.html)