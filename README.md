# Nginx Configurations for a Reverse Proxy on Red Hat Linux

Red Hat Linux 환경에서 Nginx를 Reverse Proxy로 설정하고, Backend 서버까지 완전히 구성하는 예제입니다.

## 1. 환경 준비

### Nginx 설치
```bash
# EPEL 저장소 활성화
sudo dnf install -y epel-release

# Nginx 설치
sudo dnf install -y nginx

# Nginx 서비스 시작 및 활성화
sudo systemctl start nginx
sudo systemctl enable nginx

# 방화벽 설정
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --permanent --add-service=https
sudo firewall-cmd --reload
sudo firewall-cmd --list-all
```

### Backend 서버 설치 (Node.js 예제)
```bash
# Node.js 설치
sudo dnf module install -y nodejs:18

# 또는 Python으로 간단한 Backend를 만들 수도 있습니다
sudo dnf install -y python3 python3-pip
```

## 2. Backend 서버 구성
Backend 서버 1에서 서버 4까지 만든다.

### Backend 서버 1 (포트 3001)
```bash
# 디렉토리 생성
sudo mkdir -p /var/www/backend1
cd /var/www/backend1
```

**Node.js Backend 예제** (`/var/www/backend1/app.js`):
```javascript
const http = require('http');

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({
    message: 'Response from Backend Server 1',
    port: 3001,
    timestamp: new Date().toISOString(),
    path: req.url
  }));
});

server.listen(3001, '127.0.0.1', () => {
  console.log('Backend Server 1 running on http://127.0.0.1:3001');
});
```

### Backend 서버 2 (포트 3002)
```bash
sudo mkdir -p /var/www/backend2
cd /var/www/backend2
```

**Backend 2** (`/var/www/backend2/app.js`):
```javascript
const http = require('http');

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({
    message: 'Response from Backend Server 2',
    port: 3002,
    timestamp: new Date().toISOString(),
    path: req.url
  }));
});

server.listen(3002, '127.0.0.1', () => {
  console.log('Backend Server 2 running on http://127.0.0.1:3002');
});
```

### Systemd 서비스 파일 생성

**Backend 1 서비스** (`/etc/systemd/system/backend1.service`):
```ini
[Unit]
Description=Backend Server 1
After=network.target

[Service]
Type=simple
User=nginx
WorkingDirectory=/var/www/backend1
ExecStart=/usr/bin/node /var/www/backend1/app.js
Restart=on-failure
RestartSec=10

[Install]
WantedBy=multi-user.target
```

**Backend 2 서비스** (`/etc/systemd/system/backend2.service`):
```ini
[Unit]
Description=Backend Server 2
After=network.target

[Service]
Type=simple
User=nginx
WorkingDirectory=/var/www/backend2
ExecStart=/usr/bin/node /var/www/backend2/app.js
Restart=on-failure
RestartSec=10

[Install]
WantedBy=multi-user.target
```

### Backend 서비스 시작
```bash
# 권한 설정
sudo chown -R nginx:nginx /var/www/backend1
sudo chown -R nginx:nginx /var/www/backend2

# 서비스 시작
sudo systemctl daemon-reload
sudo systemctl start backend1
sudo systemctl start backend2
sudo systemctl enable backend1
sudo systemctl enable backend2

# 상태 확인
sudo systemctl status backend1
sudo systemctl status backend2
```

### Host 등록
```bash
127.0.0.1   localhost edu.localpaas.cloud cai.localpaas.cloud
```

## 3. Nginx Reverse Proxy 구성

### 기본 구성 파일 (`/etc/nginx/nginx.conf`)
```nginx
# For more information on configuration, see:
#   * Official English Documentation: http://nginx.org/en/docs/
#   * Official Russian Documentation: http://nginx.org/ru/docs/

user nginx;
worker_processes auto;
error_log /var/log/nginx/error.log;
pid /run/nginx.pid;

# Load dynamic modules. See /usr/share/doc/nginx/README.dynamic.
include /usr/share/nginx/modules/*.conf;

events {
    worker_connections 1024;
}

http {
    log_format  main  '$remote_addr - $remote_user [$time_local] "$request" '
                      '$status $body_bytes_sent "$http_referer" '
                      '"$http_user_agent" "$http_x_forwarded_for"';

    access_log  /var/log/nginx/access.log  main;

    sendfile            on;
    tcp_nopush          on;
    tcp_nodelay         on;
    keepalive_timeout   65;
    types_hash_max_size 4096;

    # Gzip 압축
    gzip on;
    gzip_vary on;
    gzip_proxied any;
    gzip_comp_level 6;
    gzip_types text/plain text/css text/xml text/javascript application/json application/javascript application/xml+rss;

    # Backend 서버 정의
    upstream edu.localpaas.cloud {
        least_conn;  # 로드 밸런싱 방법
        server 127.0.0.1:3001 weight=1 max_fails=3 fail_timeout=30s;
        server 127.0.0.1:3002 weight=1 max_fails=3 fail_timeout=30s;
    }

    upstream cai.localpaas.cloud {
        least_conn;  # 로드 밸런싱 방법
        server 127.0.0.1:3003 weight=1 max_fails=3 fail_timeout=30s;
        server 127.0.0.1:3004 weight=1 max_fails=3 fail_timeout=30s;
    }

    include             /etc/nginx/mime.types;
    default_type        application/octet-stream;

    # Load modular configuration files from the /etc/nginx/conf.d directory.
    # See http://nginx.org/en/docs/ngx_core_module.html#include
    # for more information.
    include /etc/nginx/conf.d/*.conf;


#    server {
#        listen       80;
#        listen       [::]:80;
#        server_name  _;
#        root         /usr/share/nginx/html;

        # Load configuration files for the default server block.
#        include /etc/nginx/default.d/*.conf;

#        error_page 404 /404.html;
#        location = /404.html {
#        }

#        error_page 500 502 503 504 /50x.html;
#        location = /50x.html {
#        }
#    }

# Settings for a TLS enabled server.
#
#    server {
#        listen       443 ssl http2;
#        listen       [::]:443 ssl http2;
#        server_name  _;
#        root         /usr/share/nginx/html;
#
#        ssl_certificate "/etc/pki/nginx/server.crt";
#        ssl_certificate_key "/etc/pki/nginx/private/server.key";
#        ssl_session_cache shared:SSL:1m;
#        ssl_session_timeout  10m;
#        ssl_ciphers PROFILE=SYSTEM;
#        ssl_prefer_server_ciphers on;
#
#        # Load configuration files for the default server block.
#        include /etc/nginx/default.d/*.conf;
#
#        error_page 404 /404.html;
#            location = /40x.html {
#        }
#
#        error_page 500 502 503 504 /50x.html;
#            location = /50x.html {
#        }
#    }

}
```

### Virtual Host 구성 (`/etc/nginx/conf.d/reverse-proxy.conf`)
```nginx
server {
    listen 80;
    server_name edu.localpaas.cloud;  # 실제 도메인으로 변경

    # 로그 설정
    access_log /var/log/nginx/reverse-proxy-access.log;
    error_log /var/log/nginx/reverse-proxy-error.log;

    # 클라이언트 요청 크기 제한
    client_max_body_size 100M;

    # API 요청을 Backend로 프록시
    location /api/ {
        proxy_pass http://edu.localpaas.cloud;
        
        # 프록시 헤더 설정
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
	proxy_set_header X-NginX-Proxy true;

        # 타임아웃 설정
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
        
        # 버퍼링 설정
        proxy_buffering on;
        proxy_buffer_size 4k;
        proxy_buffers 8 4k;
        proxy_busy_buffers_size 8k;
    }

    location /cai/ {
        proxy_pass http://cai.localpaas.cloud;

        # 프록시 헤더 설정
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-NginX-Proxy true;

        # 타임아웃 설정
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;

        # 버퍼링 설정
        proxy_buffering on;
        proxy_buffer_size 4k;
        proxy_buffers 8 4k;
        proxy_busy_buffers_size 8k;
    }

    # 정적 파일 서빙
    location /static/ {
        alias /usr/share/nginx/html/static/;
        expires 30d;
        add_header Cache-Control "public, immutable";
    }

    # Health Check 엔드포인트
    location /health {
        access_log off;
        return 200 "healthy\n";
        add_header Content-Type text/plain;
    }

    # 기본 위치
    location / {
        root /usr/share/nginx/html; 
        index index.html index.htm;
        try_files $uri $uri/ =404;
    }
}
```

### HTTPS 구성 (선택사항)
```nginx
server {
    listen 443 ssl http2;
    server_name edu.localpaas.cloud;

    # SSL 인증서 (Let's Encrypt 사용 권장)
    ssl_certificate /etc/ssl/certs/your-cert.crt;
    ssl_certificate_key /etc/ssl/private/your-key.key;
    
    # SSL 설정
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;

    # 나머지 설정은 위와 동일
    location /api/ {
        proxy_pass http://edu.localpaas.cloud/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

# HTTP를 HTTPS로 리다이렉트
server {
    listen 80;
    server_name edu.localpaas.cloud;
    return 301 https://$server_name$request_uri;
}
```

## 4. 테스트 및 적용

```bash
# Nginx 설정 테스트
sudo nginx -t

# Nginx 재시작
sudo systemctl restart nginx

# 상태 확인
sudo systemctl status nginx

# Backend 서버 확인
curl http://localhost:3001
curl http://localhost:3002

# Reverse Proxy 테스트
curl http://localhost/api
```

## 5. 모니터링 및 로그 확인

```bash
# Nginx 로그 실시간 확인
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log

# Backend 로그 확인
sudo journalctl -u backend1 -f
sudo journalctl -u backend2 -f

# 프로세스 확인
ps aux | grep nginx
ps aux | grep node
```

## 6. SELinux 설정 (Red Hat 특화)

```bash
# SELinux가 활성화된 경우
sudo setsebool -P httpd_can_network_connect 1

# 포트 허용
sudo semanage port -a -t http_port_t -p tcp 3001
sudo semanage port -a -t http_port_t -p tcp 3002
```

nginx가 Reverse Proxy로 동작하며, Backend 서버들로 요청을 로드 밸런싱하여 전달합니다.