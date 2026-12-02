param(
  [string]$Vault = "",
  [string]$Token = "",
  [switch]$NoLaunch,
  [switch]$NoBrowser,
  [switch]$Force,
  [switch]$NoProcessCheck
)

$ErrorActionPreference = "Stop"
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}

$Port = 9527
$PluginId = "yan-content"
$ExtensionUrl = "https://www.wechatsync.com/#install"

function Write-Step($text) { Write-Host "`n== $text ==" -ForegroundColor Cyan }
function Write-Ok($text) { Write-Host "  [OK] $text" -ForegroundColor Green }
function Write-Warn($text) { Write-Host "  [!] $text" -ForegroundColor Yellow }
function Write-Err($text) { Write-Host "  [X] $text" -ForegroundColor Red }

function Get-ObsidianVaults {
  $configPath = Join-Path $env:APPDATA "obsidian\obsidian.json"
  if (-not (Test-Path $configPath)) { return @() }
  try {
    $json = Get-Content $configPath -Raw -Encoding UTF8 | ConvertFrom-Json
  } catch { return @() }
  $paths = @()
  if ($json.vaults) {
    foreach ($prop in $json.vaults.PSObject.Properties) {
      $p = $prop.Value.path
      if ($p) { $paths += [string]$p }
    }
  }
  return $paths
}

function Read-JsonFile($path) {
  if (-not (Test-Path $path)) { return $null }
  $raw = Get-Content $path -Raw -Encoding UTF8
  if (-not $raw -or -not $raw.Trim()) { return $null }
  return ($raw | ConvertFrom-Json)
}

function Write-JsonFile($path, $object) {
  $json = $object | ConvertTo-Json -Depth 30
  [IO.File]::WriteAllText($path, $json, (New-Object Text.UTF8Encoding($false)))
}

function Test-PortOpen($port) {
  try {
    $client = New-Object Net.Sockets.TcpClient
    $iar = $client.BeginConnect("127.0.0.1", $port, $null, $null)
    if (-not $iar.AsyncWaitHandle.WaitOne(800)) { $client.Close(); return $false }
    $client.EndConnect($iar)
    $client.Close()
    return $true
  } catch { return $false }
}

function Find-ObsidianExe {
  $candidates = @()
  $uninstall = @()
  $uninstall += Get-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*" -ErrorAction SilentlyContinue
  $uninstall += Get-ItemProperty "HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*" -ErrorAction SilentlyContinue
  foreach ($item in $uninstall) {
    if ($item.DisplayName -match "Obsidian" -and $item.DisplayIcon) {
      $candidates += ($item.DisplayIcon -replace ',\d+$', '')
    }
  }
  $candidates += "D:\Program Files (x86)\Obsidian\Obsidian.exe"
  $candidates += "$env:LOCALAPPDATA\Obsidian\Obsidian.exe"
  $candidates += "$env:LOCALAPPDATA\Programs\obsidian\Obsidian.exe"
  $candidates += "C:\Program Files\Obsidian\Obsidian.exe"
  foreach ($c in $candidates) {
    if ($c -and (Test-Path $c)) { return $c }
  }
  return $null
}

Write-Host "Yan-Content 多平台桥接一键配置" -ForegroundColor White
Write-Host "--------------------------------" -ForegroundColor DarkGray

# 1. 定位 vault
Write-Step "1/5 查找 Obsidian 知识库"
$vaults = Get-ObsidianVaults
if ($Vault) {
  $vaultPath = $Vault
} elseif ($vaults.Count -eq 0) {
  Write-Err "没有找到 Obsidian 配置，请先打开一次 Obsidian。"
  exit 1
} elseif ($vaults.Count -eq 1) {
  $vaultPath = $vaults[0]
} else {
  Write-Host "找到多个知识库："
  for ($i = 0; $i -lt $vaults.Count; $i++) { Write-Host ("  [{0}] {1}" -f ($i + 1), $vaults[$i]) }
  $choice = Read-Host "请输入序号"
  $idx = 0
  if (-not [int]::TryParse($choice, [ref]$idx) -or $idx -lt 1 -or $idx -gt $vaults.Count) {
    Write-Err "序号无效。"
    exit 1
  }
  $vaultPath = $vaults[$idx - 1]
}
$vaultPath = $vaultPath.TrimEnd('\', '/')
Write-Ok $vaultPath

$pluginDir = Join-Path $vaultPath ".obsidian\plugins\$PluginId"
if (-not (Test-Path $pluginDir)) {
  Write-Err "这个库还没有安装 Yan-Content。"
  Write-Host "请先在 Obsidian 的「设置 → 第三方插件 → 浏览」里搜索 Yan-Content 并安装，然后再运行本脚本。"
  exit 1
}
Write-Ok "已安装插件：$pluginDir"

# 2. 关闭 Obsidian
Write-Step "2/5 检查 Obsidian 是否在运行"
$proc = Get-Process obsidian -ErrorAction SilentlyContinue
if ($proc -and -not $NoProcessCheck) {
  if (-not $Force) {
    $answer = Read-Host "配置需要重启 Obsidian，现在关闭它吗？(Y/N)"
    if ($answer -notmatch '^[Yy]') {
      Write-Warn "已取消。请手动退出 Obsidian 后重跑。"
      exit 1
    }
  }
  taskkill /IM Obsidian.exe | Out-Null
  for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Milliseconds 500
    if (-not (Get-Process obsidian -ErrorAction SilentlyContinue)) { break }
  }
  if (Get-Process obsidian -ErrorAction SilentlyContinue) {
    Write-Err "Obsidian 没有完全退出，请手动关闭后重跑。"
    exit 1
  }
}
Write-Ok "Obsidian 已关闭"

# 3. 获取 Token
Write-Step "3/5 配置浏览器扩展 Token"
if (-not $NoBrowser) {
  Write-Host "即将打开 WechatSync 扩展安装页。"
  Write-Host "步骤：安装扩展 → 打开扩展设置 → 启用「MCP 连接」→ 复制 Token。"
  Start-Process $ExtensionUrl | Out-Null
}
if (-not $Token) {
  $Token = Read-Host "把扩展里的 Token 粘贴到这里（直接回车取消）"
}
$Token = ($Token | Out-String).Trim()
if (-not $Token) {
  Write-Err "没有填写 Token，已取消。"
  exit 1
}
Write-Ok "Token 已接收（长度 $($Token.Length)）"

# 4. 写入插件配置
Write-Step "4/5 写入桥接配置"
$dataPath = Join-Path $pluginDir "data.json"
if (Test-Path $dataPath) {
  Copy-Item $dataPath "$dataPath.bak" -Force
  Write-Ok "已备份 data.json"
}
$settings = Read-JsonFile $dataPath
if (-not $settings) { $settings = [pscustomobject]@{} }

if (-not ($settings.PSObject.Properties.Name -contains "openWechatSync")) {
  $settings | Add-Member -NotePropertyName openWechatSync -NotePropertyValue ([pscustomobject]@{}) -Force
}
$ows = $settings.openWechatSync
foreach ($pair in @(@("enabled", $true), @("port", $Port), @("token", $Token))) {
  if (-not ($ows.PSObject.Properties.Name -contains $pair[0])) {
    $ows | Add-Member -NotePropertyName $pair[0] -NotePropertyValue $pair[1] -Force
  } else {
    $ows.($pair[0]) = $pair[1]
  }
}
Write-JsonFile $dataPath $settings
Write-Ok "已写入端口 $Port 和 Token"

$communityPath = Join-Path $vaultPath ".obsidian\community-plugins.json"
$plugins = @()
if (Test-Path $communityPath) {
  try {
    $parsed = Read-JsonFile $communityPath
    if ($parsed -is [array]) { $plugins = @($parsed) }
  } catch { $plugins = @() }
}
if ($plugins -notcontains $PluginId) {
  $plugins += $PluginId
  [IO.File]::WriteAllText($communityPath, (ConvertTo-Json -InputObject @($plugins) -Compress), (New-Object Text.UTF8Encoding($false)))
  Write-Ok "已在 community-plugins.json 中启用插件"
} else {
  Write-Ok "插件已在启用列表中"
}

# 5. 启动并验证
Write-Step "5/5 启动 Obsidian 并检查桥接端口"
if (-not $NoLaunch) {
  $exe = Find-ObsidianExe
  if (-not $exe) {
    Write-Warn "没有找到 Obsidian.exe，请手动打开 Obsidian。"
  } else {
    Start-Process $exe
    Write-Ok "已启动 Obsidian"
  }
}

$open = $false
if (-not $NoLaunch) {
  for ($i = 0; $i -lt 40; $i++) {
    Start-Sleep -Milliseconds 750
    if (Test-PortOpen $Port) { $open = $true; break }
  }
}

if ($open) {
  Write-Ok "桥接已监听：127.0.0.1:$Port"
} else {
  Write-Warn "暂时没有检测到 $Port 端口。"
  Write-Warn "请确认 Obsidian 已打开、插件已启用；如果仍不行，重启 Obsidian 再看。"
}

Write-Host "`n完成。接下来：" -ForegroundColor White
Write-Host "  1. 浏览器保持打开，WechatSync 扩展保持「MCP 连接」开启；"
Write-Host "  2. 在 Obsidian 里打开一篇文章，点多平台发布，选平台同步草稿；"
Write-Host "  3. 插件只填草稿，最终发布到各平台仍需手动确认。"
Write-Host "`n如果扩展里的 Token 变了，重跑本脚本重新粘贴即可。"
