' Starts the Loupe server alone, with no window: for a PC with no screen (see README.md).
' Needs a built app first: npm run build -w apps/loupe-web (run from the repo root).
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
shell.CurrentDirectory = fso.GetParentFolderName(WScript.ScriptFullName)
shell.Run "node scripts\serve.mjs", 0, False
