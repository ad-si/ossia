# 部署 Ossia API

[English](README.md)

Ossia API 提供模型服务。目前支持通过 Audiveris 识别 PDF 和图片乐谱；音频转谱尚未实现。本文以 Ubuntu 24.04 x86-64、systemd 和 HTTPS 反向代理为例。OMR 每次处理一个任务，需要预先安装 Audiveris 5.11.0、其 Java 运行时和 OCR 语言数据，并为识别任务及结果预留足够的 CPU、内存和磁盘空间。

## 构建

在仓库根目录使用 Docker 构建并提取 Linux 可执行文件：

```sh
docker buildx build --platform linux/amd64 --load \
  -f packages/ossia-api/deploy/Dockerfile -t ossia-api-builder .
docker create --platform linux/amd64 --name ossia-api-build ossia-api-builder
docker cp ossia-api-build:/src/target/release/ossia-api ./ossia-api-linux-amd64
docker rm ossia-api-build
```

也可以在 Linux x86-64 安装 Rust 1.91 或更新版本、`cmake`、`clang`、`libclang-dev` 和 `pkg-config`，然后运行 `cargo build --release --locked -p ossia-api`。将生成的二进制和 `packages/ossia-api/deploy/` 复制到服务器。

## 安装乐谱识别依赖

上游安装包包含 Java。即使使用批处理，Audiveris 也需要 GTK 3；以下 XDG 目录供最小系统上的安装程序使用。

```sh
sudo apt update
sudo apt install -y curl ca-certificates libgtk-3-0t64
curl -fL -o /tmp/audiveris.deb \
  https://github.com/Audiveris/audiveris/releases/download/5.11.0/Audiveris-5.11.0-ubuntu24.04-x86_64.deb
sudo mkdir -p /usr/share/desktop-directories /usr/share/applications /etc/xdg/menus
sudo apt install /tmp/audiveris.deb
/opt/audiveris/bin/Audiveris -version
```

将 `/opt/audiveris/lib/app/Audiveris.cfg` 中的堆上限设为 `-Xmx1024m`，保留已有的 `java-options=` 前缀。堆上限超过 1300 MiB 时服务会拒绝启动；重新安装 Audiveris 后需检查该配置。示例 systemd 单元限制内存为 1300 MiB、swap 为 2 GiB，可根据实际机器和任务调整。

```sh
sudo useradd --system --user-group --home /var/lib/ossia-api --shell /usr/sbin/nologin ossia-api
sudo install -d -o ossia-api -g ossia-api -m 0755 /var/lib/ossia-api /var/lib/ossia-api/tessdata
curl -fL -o /tmp/eng.traineddata https://github.com/tesseract-ocr/tessdata/raw/main/eng.traineddata
sudo install -o ossia-api -g ossia-api -m 0644 /tmp/eng.traineddata /var/lib/ossia-api/tessdata/eng.traineddata
```

其他 Tesseract 语言数据也放在该目录，并在 `OSSIA_OMR_LANGUAGES` 中列出。服务账户必须能读取所有已配置的语言文件。

## 配置并启动

```sh
sudo install -o root -g root -m 0755 ossia-api-linux-amd64 /usr/local/bin/ossia-api
sudo install -o root -g root -m 0644 packages/ossia-api/deploy/ossia-api.service /etc/systemd/system/ossia-api.service
sudo install -o root -g root -m 0600 packages/ossia-api/deploy/ossia-api.env.example /etc/ossia-api.env
sudoedit /etc/ossia-api.env
sudo systemctl daemon-reload
sudo systemctl enable --now ossia-api
sudo systemctl status ossia-api
sudo journalctl -u ossia-api -n 100 --no-pager
```

将 `OSSIA_API_TOKEN` 设为不含空白的长随机单行密钥，可用 `openssl rand -hex 32` 生成；环境文件保持 `0600` 权限。

| 环境变量                    | 用途                                                        |
| --------------------------- | ----------------------------------------------------------- |
| `OSSIA_API_HOME`            | 绝对数据目录，默认 `/var/lib/ossia-api`。                   |
| `OSSIA_API_LISTEN`          | IP 和端口，默认 `127.0.0.1:3212`。                          |
| `OSSIA_API_TOKEN`           | 必填的 Bearer 密钥。                                        |
| `AUDIVERIS_BIN`             | Audiveris 可执行文件，默认 `/opt/audiveris/bin/Audiveris`。 |
| `OSSIA_OMR_LANGUAGES`       | `<home>/tessdata` 中的语言名称，以逗号或加号分隔。          |
| `OSSIA_OMR_MAX_JOB_SECONDS` | 单个 OMR 任务的时限，默认 1800 秒。                         |

命令行 `--home`、`--listen` 优先于环境变量。相应 `OSSIA_API_*` 变量不存在时，仍接受旧的 `OSSIA_OMR_HOME`、`OSSIA_OMR_LISTEN`、`OSSIA_OMR_TOKEN`。改变数据目录时，需同步调整 systemd 单元的 `ReadWritePaths` 和目录权限。

## 网络和客户端

建议服务仅监听本机，通过 HTTPS 反向代理对外提供访问。代理必须转发 `Authorization`，请求体上限至少 129 MiB；单个文件上限为 128 MiB。根路径部署的 Nginx 示例：

```nginx
server {
    listen 443 ssl;
    server_name api.example.com;
    ssl_certificate /path/to/fullchain.pem;
    ssl_certificate_key /path/to/privkey.pem;
    client_max_body_size 130m;
    location / {
        proxy_pass http://127.0.0.1:3212;
        proxy_set_header Host $host;
        proxy_set_header Authorization $http_authorization;
    }
}
```

替换域名和证书路径，验证配置后重载代理。若服务部署在路径前缀下，转发前应去掉前缀。已有客户端使用 `/omr` 前缀时应保留，例如 `location /omr/ { proxy_pass http://127.0.0.1:3212/; }`。客户端配置的服务地址和密钥必须与代理、服务端一致。

在 Ossia 的**模型服务 → 乐谱识别**中启用在线识别，选择**自定义**，填入 HTTPS 服务地址和访问密钥并保存。只有 loopback 地址允许 HTTP；服务地址不能包含尾随斜杠、查询参数或片段。

## 验证识谱

使用真实 PDF 和客户端配置的服务地址、密钥。不要将密钥写入 shell 历史或日志。

```sh
API_URL=http://127.0.0.1:3212
read -rs -p 'API access key: ' API_TOKEN; printf '\n'
curl -fsS "$API_URL/v1/health" | jq .
curl -fsS -H "Authorization: Bearer $API_TOKEN" "$API_URL/v1/omr/capabilities" | jq .
JOB_ID=$(curl -fsS -H "Authorization: Bearer $API_TOKEN" \
  -F 'metadata={"sourceFormat":"pdf"};type=application/json' \
  -F 'file=@/absolute/path/to/score.pdf;type=application/pdf' \
  "$API_URL/v1/omr/jobs" | jq -er .jobId)
curl -fsS -H "Authorization: Bearer $API_TOKEN" "$API_URL/v1/omr/jobs/$JOB_ID" | jq .
```

轮询最后一条命令直到 `state` 为 `done`，再下载结果：

```sh
curl -fsS -H "Authorization: Bearer $API_TOKEN" \
  "$API_URL/v1/omr/jobs/$JOB_ID/result" -o result.musicxml
unset API_TOKEN
```

为兼容现有 OMR 客户端，`/v1/capabilities` 和 `/v1/jobs...` 继续可用，使用同一个任务队列。识别结果是需要校对的草稿。已结束的任务数据在七天后或总量超过 2 GiB 时清理，排队和运行中的任务保留；日志位于 `<home>/logs`，随任务清理。

## 复用已有 OMR 数据目录

替换已有服务前，先备份数据和配置并正常停止服务，保留对外服务地址和密钥。若要保留排队任务及历史结果，可将 `OSSIA_API_HOME` 指向原 OMR 数据目录，并配置 systemd 用户、用户组和 `ReadWritePaths`，使其可以访问该目录。不要让两个服务同时使用同一数据目录。

安装新的单元和二进制、检查代理和密钥后启动服务，执行上述健康检查和真实识谱验证。验证通过前，保留旧二进制和配置以便回滚。
