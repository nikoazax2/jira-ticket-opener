const vscode = require('vscode');
const simpleGit = require('simple-git');
const { exec } = require('child_process');

/**
 * @param {vscode.ExtensionContext} context
 */
function activate(context) {
    // Enregistrer la commande
    let disposable = vscode.commands.registerCommand('jira-ticket-opener.openTicket', () => {
        openJiraTicket();
    });

    // Créer le bouton dans la barre de statut
    const statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
    statusBarItem.text = `$(link-external) Jira Ticket`;
    statusBarItem.tooltip = `Ouvrir le ticket Jira correspondant à la branche`;
    statusBarItem.command = 'jira-ticket-opener.openTicket';
    statusBarItem.show();

    context.subscriptions.push(statusBarItem, disposable);
}

async function openJiraTicket() {
    const workspaceFolders = vscode.workspace.workspaceFolders;

    if (!workspaceFolders || workspaceFolders.length === 0) {
        vscode.window.showErrorMessage('Aucun workspace ouvert.');
        return;
    }

    const workspacePath = workspaceFolders[0].uri.fsPath;
    const git = simpleGit(workspacePath);

    try {
        const branchSummary = await git.branch();
        const currentBranch = branchSummary.current;

        if (!currentBranch) {
            vscode.window.showWarningMessage('Vous n\'êtes sur aucune branche.');
            return;
        }

        // Récupérer la configuration
        const config = vscode.workspace.getConfiguration('jiraTicketOpener');
        const baseUrl = config.get('baseUrl');
        const ticketPatternStr = config.get('ticketPattern');
        const chromeProfile = config.get('chromeProfile');
        const chromePath = config.get('chromePath');

        // Créer le regex à partir du pattern configuré
        const regex = new RegExp(ticketPatternStr);
        const match = currentBranch.match(regex);

        if (!match) {
            vscode.window.showErrorMessage(`Aucun numéro de ticket trouvé dans la branche "${currentBranch}".`);
            return;
        }

        const ticketNumber = match[0];
        const jiraUrl = `${baseUrl}${ticketNumber}`;

        // Construire la commande Chrome
        const chromeCommand = `"${chromePath}" --profile-directory="${chromeProfile}" "${jiraUrl}"`;

        exec(chromeCommand, (error, stdout, stderr) => {
            if (error) {
                // Si Chrome avec profil échoue, essayer d'ouvrir avec le navigateur par défaut
                vscode.env.openExternal(vscode.Uri.parse(jiraUrl)).then(
                    () => {
                        vscode.window.showInformationMessage(`Ticket ${ticketNumber} ouvert dans le navigateur.`);
                    },
                    (err) => {
                        vscode.window.showErrorMessage(`Erreur lors de l'ouverture du ticket: ${err.message}`);
                    }
                );
            } else {
                vscode.window.showInformationMessage(`Ticket ${ticketNumber} ouvert dans Chrome.`);
            }
        });

    } catch (error) {
        vscode.window.showErrorMessage(`Erreur Git: ${error.message}`);
    }
}

function deactivate() {}

module.exports = {
    activate,
    deactivate
};
