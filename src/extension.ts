import * as vscode from 'vscode';
import * as path from 'path';
import { ProjectManager, ProjectItem } from './managers/projectManager';
import { generateProjectIcon } from './utils/iconGenerator';
import { SidebarProvider } from './providers/sidebarProvider';

interface ProjectQuickPickItem extends vscode.QuickPickItem {
  path: string;
}

export function activate(context: vscode.ExtensionContext) {
  console.log('Extension "vscode-project-switcher" is now active!');

  const projectManager = new ProjectManager(context);
  
  // 1. Register Sidebar View
  const sidebarProvider = new SidebarProvider(context.extensionUri, projectManager);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider('projectSwitcher.sidebarView', sidebarProvider)
  );

  // Register current project on activation
  projectManager.addCurrentWorkspace();

  // Refresh sidebar when projects change
  const watcher = vscode.workspace.onDidChangeWorkspaceFolders(() => {
    projectManager.addCurrentWorkspace();
    sidebarProvider.refresh();
  });
  context.subscriptions.push(watcher);

  // Status Bar Item (Kept as a shortcut)
  const statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 10000);
  statusBarItem.command = 'projectSwitcher.switch';
  
  const currentWorkspace = vscode.workspace.workspaceFolders?.[0];
  if (currentWorkspace) {
    statusBarItem.text = `$(folder-opened) ${currentWorkspace.name}`;
    statusBarItem.tooltip = `切换项目 (当前: ${currentWorkspace.uri.fsPath})`;
  } else {
    statusBarItem.text = `$(folder) 无项目`;
    statusBarItem.tooltip = '切换项目';
  }
  statusBarItem.show();
  context.subscriptions.push(statusBarItem);

  // Command: Switch Project (Used by StatusBar and Command Palette)
  const switchCommand = vscode.commands.registerCommand('projectSwitcher.switch', async () => {
    const history = projectManager.getHistory();
    const currentPath = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;

    // Generate QuickPick Items
    const items: ProjectQuickPickItem[] = history.map(project => {
      const isCurrent = project.path === currentPath;
      const iconUri = vscode.Uri.parse(generateProjectIcon(project.name));
      
      return {
        label: project.name,
        description: isCurrent ? '(当前项目)' : project.path,
        detail: isCurrent ? '当前打开的工作区' : undefined,
        iconPath: iconUri,
        // Store the full object for retrieval
        picked: isCurrent,
        path: project.path // Custom property attached
      };
    });

    const selected = await vscode.window.showQuickPick(items, {
      placeHolder: '搜索并切换项目...',
      matchOnDescription: true,
      matchOnDetail: true
    });

    if (selected) {
      const uri = vscode.Uri.file(selected.path);
      await vscode.commands.executeCommand('vscode.openFolder', uri, {
        forceNewWindow: false // Open in current window
      });
    }
  });

  context.subscriptions.push(switchCommand);
}

export function deactivate() {}
