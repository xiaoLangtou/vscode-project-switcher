import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';

export interface ProjectItem {
  name: string;
  path: string;
  lastUsed: number;
  exists?: boolean;
}

const STORAGE_KEY = 'recentProjects';

export class ProjectManager {
  constructor(private context: vscode.ExtensionContext) {}

  /**
   * Add current workspace to history
   */
  public async addCurrentWorkspace() {
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders || workspaceFolders.length === 0) {
      return;
    }

    // Use the first folder as the main project
    const currentFolder = workspaceFolders[0];
    const item: ProjectItem = {
      name: currentFolder.name,
      path: currentFolder.uri.fsPath,
      lastUsed: Date.now(),
      exists: true
    };

    await this.addToHistory(item);
  }

  private async addToHistory(item: ProjectItem) {
    // Clean input item to avoid storing transient state if we wanted to, 
    // but storing 'exists' is fine or we can strip it. 
    // Let's store it or just ignore it on read.
    // Actually, let's strip 'exists' before saving to keep storage clean?
    // No, we can just overwrite it on getHistory.
    
    let history = this.getHistory(false); // Get raw history without checking existence to avoid IO here
    
    // Remove existing entry with same path to update position
    history = history.filter(p => p.path !== item.path);
    
    // Add to top
    history.unshift(item);

    // Limit size (e.g. 50)
    if (history.length > 50) {
      history = history.slice(0, 50);
    }

    await this.context.globalState.update(STORAGE_KEY, history);
  }

  public getHistory(checkExistence: boolean = true): ProjectItem[] {
    const history = this.context.globalState.get<ProjectItem[]>(STORAGE_KEY) || [];
    
    if (!checkExistence) {
      return history;
    }

    return history.map(item => ({
      ...item,
      exists: fs.existsSync(item.path)
    }));
  }

  public async removeProject(itemPath: string) {
    let history = this.getHistory();
    history = history.filter(p => p.path !== itemPath);
    await this.context.globalState.update(STORAGE_KEY, history);
  }
}
