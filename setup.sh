# Shared by the .command files: creates the password, starts PostgreSQL and installs the packages.
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:$HOME/.docker/bin:/Applications/Docker.app/Contents/Resources/bin"
stop() { echo; echo "$1"; exit 1; }

command -v node >/dev/null || stop "Node.js was not found. Install the LTS version from https://nodejs.org and try again."
node -e 'process.exit(process.versions.node.split(".")[0] < 20 ? 1 : 0)' || stop "Node.js 20 or later is needed. This computer has $(node -v)."
command -v docker >/dev/null || stop "Docker was not found. Install Docker Desktop and try again."

if [ ! -e backend/.env ]; then
    (umask 077 && sed "s/^DB_PASSWORD=.*/DB_PASSWORD=$(openssl rand -hex 24)/; /^#/d" backend/.env.example > backend/.env) || exit 1
    echo "Created backend/.env with a new random password."
fi
# The limited database account has its own password
if ! grep -q "^DB_APP_PASSWORD=." backend/.env || grep -q "^DB_APP_PASSWORD=change_me" backend/.env; then
    (umask 077 && { grep -v "^DB_APP_PASSWORD=" backend/.env; echo "DB_APP_PASSWORD=$(openssl rand -hex 24)"; } > backend/.env.new && mv backend/.env.new backend/.env) || exit 1
fi

if ! docker info >/dev/null 2>&1; then
    echo "Starting Docker Desktop. If it asks you something, answer it there."
    open -a Docker
    for _ in $(seq 60); do docker info >/dev/null 2>&1 && break; sleep 3; done
    docker info >/dev/null 2>&1 || stop "Docker did not start. Open Docker Desktop yourself, then try again."
fi
echo "Starting PostgreSQL..."
docker compose --env-file backend/.env up -d --wait || stop "PostgreSQL did not start. See the message above."

# Installs the packages the first time, and again when the list of packages has changed
install() {
    cmp -s "$1/package-lock.json" "$1/node_modules/.installed" && return
    echo "Installing the $1 packages..."
    npm ci --prefix "$1" --no-fund --no-audit || stop "The packages were not installed. Check your internet connection."
    cp "$1/package-lock.json" "$1/node_modules/.installed"
}
install backend

# Demo accounts, and sample data the first time
node backend/scripts/demo-data.js || stop "The demo accounts were not created. See the message above."
