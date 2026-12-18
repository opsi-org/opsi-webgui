FROM node:26-bookworm

ARG USER
ARG UID
ARG ADDON_NAME
ARG ADDON_ID

ENV DEV_USER=${USER:-dev} \
	DEV_UID=${UID:-1000} \
	ADDON_ID=${ADDON_ID:-webgui} \
	OPSI_REPO=https://download.opensuse.org/repositories/home:/uibmz:/opsi:/4.3:/development/Debian_12/ \
	PYTHONFAULTHANDLER=1 \
	PYTHONUNBUFFERED=1

# System dependencies (single layer, no cache)
RUN mkdir -p /usr/local/share/keyrings \
	&& curl -fsSL $OPSI_REPO/Release.key | gpg --dearmor > /usr/local/share/keyrings/opsi-obs.gpg \
	&& echo "deb [signed-by=/usr/local/share/keyrings/opsi-obs.gpg] $OPSI_REPO/ /" > /etc/apt/sources.list.d/opsi.list \
	&& printf 'Package: redis-server redis-tools\nPin: origin download.opensuse.org\nPin-Priority: 1001\n' > /etc/apt/preferences.d/redis-opsi \
	&& apt-get update \
	&& apt-get --yes --no-install-recommends install \
	mariadb-client \
	libmariadb-dev \
	librsync2 \
	sudo \
	git \
	vim \
	netcat-openbsd \
	supervisor \
	mariadb-server \
	redis-server \
	redis-timeseries \
	opsi-utils \
	&& apt-get clean \
	&& rm -rf /var/lib/apt/lists/*

ENV UV_PYTHON=3.15 \
	RUSTUP_HOME=/opt/rustup \
	PATH="/opt/cargo/bin:/root/.local/bin:${PATH}"

# Install uv and install specified Python version for subsequent builds and scripts
RUN curl -LsSf https://astral.sh/uv/install.sh | sh \
	&& uv --version \
	&& uv python install "$UV_PYTHON" \
	&& chmod a+rx /root /root/.local /root/.local/bin \
	&& chmod a+rX /root/.local/bin/uv

# Ensure Rust toolchain is set to stable for subsequent builds and scripts
# Required by blake3 for Python 3.15, since it needs a Rust compiler to build wheel.
RUN curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | CARGO_HOME=/opt/cargo sh -s -- -y --no-modify-path \
	&& rustup default stable

COPY docker/files/ /

# Redis + MySQL runtime dirs
RUN sed -i 's/^daemonize yes/daemonize no/' /etc/redis/redis.conf \
	&& sed -i 's|^dir \./|dir /var/lib/redis|' /etc/redis/redis.conf \
	&& mkdir -p /var/run/redis /var/lib/redis && chown redis:redis /var/run/redis /var/lib/redis \
	&& install -m 755 -o mysql -g root -d /var/run/mysqld /var/log/mysql

# Users and groups
# NOTE: ${DEV_USER} may already exist (e.g. CI builds with USER=root/UID=0).
RUN (getent passwd ${DEV_USER} || useradd --create-home -s /bin/bash ${DEV_USER}) \
	&& (getent group opsifileadmins || groupadd opsifileadmins) \
	&& (getent group opsiadmin || groupadd opsiadmin) \
	&& (getent passwd opsiconfd || useradd --system -g opsifileadmins -d /var/lib/opsi -s /bin/bash opsiconfd) \
	&& (getent passwd pcpatch || useradd --system -g opsifileadmins -d /var/lib/opsi -s /bin/false pcpatch) \
	&& (getent passwd adminuser || useradd --create-home --home-dir /home/adminuser -s /bin/bash adminuser) \
	&& echo "adminuser:adminuser" | chpasswd \
	&& adduser adminuser opsifileadmins \
	&& adduser adminuser opsiadmin \
	&& adduser opsiconfd shadow \
	&& echo "${DEV_USER}:adminuser" | chpasswd \
	&& adduser ${DEV_USER} opsifileadmins \
	&& adduser ${DEV_USER} opsiadmin \
	&& adduser ${DEV_USER} sudo \
	&& adduser ${DEV_USER} shadow \
	&& echo "${DEV_USER} ALL=(ALL) NOPASSWD:ALL" >> /etc/sudoers \
	&& DEV_HOME="$(getent passwd ${DEV_USER} | cut -d: -f6)" \
	&& if [ "${DEV_HOME}" != "/root" ]; then \
	cp /root/.bashrc "${DEV_HOME}/.bashrc" \
	&& cp /root/.bash_history "${DEV_HOME}/.bash_history" \
	&& chown -R ${DEV_USER}:${DEV_USER} "${DEV_HOME}/"; \
	fi

# opsi directory structure
RUN mkdir -p /var/lib/opsiconfd/addons \
	/var/lib/opsi/depot \
	/var/lib/opsi/public \
	/var/lib/opsi/repository \
	/var/lib/opsi/workbench \
	/var/lib/opsi/tmp \
	/var/lib/opsi/tmp/file-transfer \
	/var/lib/opsi/backup \
	/var/lib/opsi/ntfs-images \
	/var/log/opsi/opsiconfd \
	/var/log/opsi/bootimage \
	/var/log/opsi/clientconnect \
	/var/log/opsi/instlog \
	/var/log/opsi/userlogin \
	/etc/opsi/ssl \
	/etc/opsi/licenses \
	/tftpboot /workspace \
	&& chown -R opsiconfd:opsifileadmins /var/lib/opsiconfd /var/lib/opsi /var/log/opsi /etc/opsi \
	&& chmod 770 /etc/opsi/ssl /var/lib/opsiconfd /var/lib/opsi \
	&& chown -R ${DEV_USER}:${DEV_USER} /workspace \
	&& chmod +x /entrypoint.sh /test-entrypoint.sh

# Addon symlink
RUN ln -sf /workspace/backend/${ADDON_ID} /var/lib/opsiconfd/addons/${ADDON_ID}

# Install OpenSpec CLI globally using npm
RUN npm install -g pnpm @fission-ai/openspec@1.16.0

# Playwright / Chromium system libraries for the e2e suite.
RUN apt-get update \
	&& apt-get --yes --no-install-recommends install \
	libnss3 \
	libnspr4 \
	libatk1.0-0 \
	libatk-bridge2.0-0 \
	libatspi2.0-0 \
	libcups2 \
	libdrm2 \
	libxkbcommon0 \
	libxcomposite1 \
	libxdamage1 \
	libxfixes3 \
	libxrandr2 \
	libgbm1 \
	libpango-1.0-0 \
	libcairo2 \
	libasound2 \
	&& apt-get clean && rm -rf /var/lib/apt/lists/*

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s \
	CMD curl -fsk "https://localhost:${OPSICONFD_PORT:-4447}/admin/healthy" || exit 1

WORKDIR /workspace
