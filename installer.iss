; Inno Setup 安装脚本 for Aegis Alpha
; 用法：安装 Inno Setup 6+ 后，右键此文件 → Compile
; 或者命令行：ISCC.exe installer.iss

#define AppName "Aegis Alpha"
#define AppVersion "0.2.0"
#define AppPublisher "Aegis Alpha"
#define AppURL "https://github.com/your-org/aegis-alpha"
#define AppExeName "AegisAlpha.exe"

[Setup]
AppId={{B8F1A3D2-6E5C-4A1B-9F7D-2C4E8A0B6D1F}}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher={#AppPublisher}
AppPublisherURL={#AppURL}
AppSupportURL={#AppURL}
AppUpdatesURL={#AppURL}
DefaultDirName={autopf}\{#AppName}
DefaultGroupName={#AppName}
AllowNoIcons=yes
; 输出目录和文件名
OutputDir=dist\installer
OutputBaseFilename=AegisAlpha-Setup-{#AppVersion}
; 安装包外观
SetupIconFile=frontend\public\favicon.ico
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
; 要求 Windows 10+
MinVersion=10.0
; 不需要管理员权限（用户级安装）
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"
Name: "chinesesimplified"; MessagesFile: "compiler:Languages\ChineseSimplified.isl"

[Tasks]
Name: "desktopicon"; Description: "创建桌面快捷方式"; GroupDescription: "附加快捷方式:"

[Files]
; PyInstaller COLLECT 输出的整个目录
Source: "dist\AegisAlpha\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\{#AppName}"; Filename: "{app}\{#AppExeName}"
Name: "{group}\卸载 {#AppName}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#AppExeName}"; Description: "启动 {#AppName}"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
; 删除用户数据（数据库、日志）
Type: filesandordirs; Name: "{app}\data"
Type: filesandordirs; Name: "{app}\logs"
