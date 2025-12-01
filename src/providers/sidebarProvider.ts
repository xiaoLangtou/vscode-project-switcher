import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { ProjectManager, ProjectItem } from '../managers/projectManager';
import { generateProjectIcon } from '../utils/iconGenerator';
import { getColorForString } from '../utils/colors';

export class SidebarProvider implements vscode.WebviewViewProvider {
  _view?: vscode.WebviewView;

  constructor(
    private readonly _extensionUri: vscode.Uri,
    private readonly _projectManager: ProjectManager
  ) {}

  public resolveWebviewView(
    webviewView: vscode.WebviewView,
    context: vscode.WebviewViewResolveContext,
    _token: vscode.CancellationToken,
  ) {
    this._view = webviewView;

    webviewView.webview.options = {
      // Allow scripts in the webview
      enableScripts: true,
      localResourceRoots: [this._extensionUri],
    };

    webviewView.webview.html = this._getHtmlForWebview(webviewView.webview);

    // Listen for messages from the UI
    webviewView.webview.onDidReceiveMessage(async (data) => {
      switch (data.type) {
        case 'switchProject': {
          const uri = vscode.Uri.file(data.path);
          await vscode.commands.executeCommand('vscode.openFolder', uri, {
            forceNewWindow: false
          });
          break;
        }
        case 'refresh': {
          this.refresh();
          break;
        }
        case 'ready': {
          this.refresh();
          break;
        }
        case 'openProject': {
          const uris = await vscode.window.showOpenDialog({
            canSelectFiles: false,
            canSelectFolders: true,
            canSelectMany: false
          });
          if (uris && uris.length > 0) {
             await vscode.commands.executeCommand('vscode.openFolder', uris[0], {
               forceNewWindow: false
             });
          }
          break;
        }
        case 'createProject': {
          // 0. Select Project Type
          const projectType = await vscode.window.showQuickPick(
            [
              { label: '📂 空白项目', description: '创建一个空文件夹', type: 'empty' },
              { label: '⚡ Vue 项目', description: '使用 create-vue (Vite)', type: 'vue' },
              { label: '⚛️ React 项目', description: '使用 Vite + React', type: 'react' },
              { label: '💚 Nuxt 项目', description: '使用 Nuxi Init', type: 'nuxt' },
              { label: '🚀 Vite 通用', description: '使用 Vite 创建其他框架', type: 'vite' }
            ],
            { placeHolder: '选择项目类型' }
          );

          if (!projectType) { return; }

          // 1. Select parent directory
          const parentUris = await vscode.window.showOpenDialog({
            canSelectFiles: false,
            canSelectFolders: true,
            canSelectMany: false,
            openLabel: '选择创建位置'
          });
          
          if (!parentUris || parentUris.length === 0) {
            return;
          }
          
          const parentPath = parentUris[0].fsPath;

          // 2. Input project name
          const projectName = await vscode.window.showInputBox({
            prompt: '输入新项目名称',
            placeHolder: 'my-awesome-project',
            validateInput: (value) => {
              if (!value) {
                return '项目名称不能为空';
              }
              if (fs.existsSync(path.join(parentPath, value))) {
                return '该目录下已存在同名文件夹';
              }
              if (/[/\\:?*"<>|]/.test(value)) {
                return '名称包含非法字符';
              }
              return null;
            }
          });

          if (!projectName) {
            return;
          }

          const newProjectPath = path.join(parentPath, projectName);

          // 3. Execute based on type
          if (projectType.type === 'empty') {
            try {
              fs.mkdirSync(newProjectPath);
              const newUri = vscode.Uri.file(newProjectPath);
              await vscode.commands.executeCommand('vscode.openFolder', newUri, {
                forceNewWindow: false
              });
            } catch (error) {
              vscode.window.showErrorMessage(`创建项目失败: ${error}`);
            }
          } else {
            // For generators, we use the terminal
            let command = '';
            switch (projectType.type) {
              case 'vue':
                command = `npm create vue@latest ${projectName}`;
                break;
              case 'react':
                command = `npm create vite@latest ${projectName} -- --template react`;
                break;
              case 'nuxt':
                command = `npx nuxi@latest init ${projectName}`;
                break;
              case 'vite':
                command = `npm create vite@latest ${projectName}`;
                break;
            }

            const terminal = vscode.window.createTerminal({
              name: 'Create Project',
              cwd: parentPath
            });
            terminal.show();
            terminal.sendText(command);
            
            // Show a message with an action button to open the project after creation
            const selection = await vscode.window.showInformationMessage(
              `正在创建项目 "${projectName}"... 请在终端完成后续操作，完成后点击下方按钮打开项目。`,
              '打开新项目'
            );

            if (selection === '打开新项目') {
               const newUri = vscode.Uri.file(newProjectPath);
               if (fs.existsSync(newProjectPath)) {
                 await vscode.commands.executeCommand('vscode.openFolder', newUri, {
                   forceNewWindow: false
                 });
               } else {
                 vscode.window.showErrorMessage(`路径不存在: ${newProjectPath}。可能创建未完成或失败。`);
               }
            }
          }
          break;
        }
        case 'cloneRepo': {
          await vscode.commands.executeCommand('git.clone');
          break;
        }
      }
    });

    // Initial render (still keep this for first load)
    this.refresh();
  }

  public refresh() {
    if (this._view) {
      const history = this._projectManager.getHistory();
      const currentPath = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
      
      this._view.webview.postMessage({
        type: 'updateProjects',
        projects: history,
        currentPath: currentPath
      });
    }
  }

  private _getHtmlForWebview(webview: vscode.Webview) {
    // Load HTML from file
    // In production, files should be in 'out/view/sidebar.html'
    // In dev, we also compile to 'out', so we should copy the html there.
    
    const htmlPath = vscode.Uri.joinPath(this._extensionUri, 'out', 'view', 'sidebar.html');
    
    try {
        if (!fs.existsSync(htmlPath.fsPath)) {
           // Fallback for dev if not copied yet, try src
           const srcPath = vscode.Uri.joinPath(this._extensionUri, 'src', 'view', 'sidebar.html');
           return fs.readFileSync(srcPath.fsPath, 'utf-8');
        }
        let htmlContent = fs.readFileSync(htmlPath.fsPath, 'utf-8');
        return htmlContent;
    } catch (e) {
        console.error('Error loading sidebar HTML:', e);
        return `<!DOCTYPE html><body>Error loading HTML: ${e}</body>`;
    }
  }
}
