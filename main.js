const { app, BrowserWindow, ipcMain, dialog, Menu, Tray } = require('electron');
const path = require('path');
const fs = require('fs');
app.disableHardwareAcceleration();
const notesFilePath = path.join(app.getPath('userData'), 'notes.json');

let isQuitting = false;
let tray = null;

function createWindow() {
    const win = new BrowserWindow({
        width: 900,
        height: 600,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false
        }
    });
    win.loadFile('index.html');
    win.on('close', (e) => {
        if (!isQuitting) {
            e.preventDefault();
            win.hide();
        }
    });
}

app.on('before-quit', () => {
    isQuitting = true;
});

app.whenReady().then(() => {
    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    }); 

    const getMainWindow = () => BrowserWindow.getAllWindows()[0];

    const menuTemplate = [
        {
            label: 'File',
            submenu: [
                {
                    label: 'New Note',
                    accelerator: 'CmdOrCtrl+N',
                    click: () => {
                        const win = getMainWindow();
                        if (win) {
                            win.webContents.send('menu-new-note');
                        }
                    }
                },
                {
                    label: 'Open File',
                    accelerator: 'CmdOrCtrl+O',
                    click: () => {
                        const win = getMainWindow();
                        if (win) {
                            win.webContents.send('menu-open-note');
                        }
                    }
                },
                {
                    label: 'Save',
                    accelerator: 'CmdOrCtrl+S',
                    click: () => {
                        const win = getMainWindow();
                        if (win) {
                            win.webContents.send('menu-save-note');
                        }
                    }
                },
                {
                    label: 'Save As',
                    accelerator: 'CmdOrCtrl+Shift+S',
                    click: () => {
                        const win = getMainWindow();
                        if (win) {
                            win.webContents.send('menu-save-as');
                        }
                    }
                },
                { type: 'separator' },
                {
                    label: 'Quit',
                    accelerator: 'CmdOrCtrl+Q',
                    click: () => app.quit()
                }
            ]
        }
    ];
    const menu = Menu.buildFromTemplate(menuTemplate);
    Menu.setApplicationMenu(menu);
    // new tray implementation
    tray = new Tray(path.join(__dirname, 'tray_icon.jpg'));

    tray.setToolTip('Quick Note Taker');

    tray.on('double-click', () => {
        const win = BrowserWindow.getAllWindows()[0];

        if (win) {
            if (win.isVisible()) {
                win.hide();
            } else {
                win.show();
            }
        }
    });
    
    const trayMenu = Menu.buildFromTemplate([
        {
            label: 'Show App',
            click: () => {
                const win = BrowserWindow.getAllWindows()[0];
                if (win) {
                    win.show();
                }
            }
        },
        {
            label: 'Quit',
            click: () => app.quit()
        }
    ]);
    
    tray.setContextMenu(trayMenu);
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

function readNotes() {
    if (fs.existsSync(notesFilePath)) {
        const data = fs.readFileSync(notesFilePath, 'utf-8');
        return JSON.parse(data);
    }
    return [];
}
function writeNotes(notes) {
    fs.writeFileSync(notesFilePath, JSON.stringify(notes, null, 2), 'utf-8');
}
 
//IPC handlers for note operations
ipcMain.handle('save-note', async (event, text) => {
    const filePath = path.join(app.getPath('documents'), 'quicknote.txt');
    fs.writeFileSync(filePath, text, 'utf-8');
    return { success: true };
});

ipcMain.handle('load-note', async () => {
    const filePath = path.join(app.getPath('documents'), 'quicknote.txt');
    if (fs.existsSync(filePath)) {
        return fs.readFileSync(filePath, 'utf-8');
    }
    return '';
});

ipcMain.handle('save-as', async (event, text) => {
    const result = await dialog.showSaveDialog({
        defaultPath: 'mynote.txt',
        filters: [{ name: 'Text Files', extensions: ['txt'] }]
    });

    if (result.canceled) {
        return { success: false };
    }
    fs.writeFileSync(result.filePath, text, 'utf-8');
    return { success: true, filePath: result.filePath };
});

ipcMain.handle('get-note', async () => {
    return readNotes();
});

ipcMain.handle('delete-note', async (event, noteId) => {
    const notes = readNotes();
    const filtered = notes.filter(n => n.id !== noteId);
    writeNotes(filtered);
    return { success: true };
});

ipcMain.handle('save-note-json', async (event, note) => {
    const notes = readNotes();
    const index = notes.findIndex(n => n.id === note.id);
    const now = new Date().toISOString();
    if (index === -1) {
        notes.push({ ...note, createdAt: now, updatedAt: now });
    } else {
        notes[index] = { ...notes[index], ...note, updatedAt: now };
    }
    writeNotes(notes);
    return { success: true };
});
