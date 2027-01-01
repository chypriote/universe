' Starts Loupe and opens its window, with no console window. Closing Loupe's window stops it.
' Needs a built app first: npm run build -w apps/loupe-web (run from the repo root).
' Errors are not shown here; start-loupe.cmd shows them.
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
shell.CurrentDirectory = fso.GetParentFolderName(WScript.ScriptFullName)
shell.Run "node scripts\launch.mjs", 0, False
