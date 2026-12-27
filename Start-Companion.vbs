Set shell = CreateObject("WScript.Shell")
Set env = shell.Environment("PROCESS")
On Error Resume Next
env.Remove "ELECTRON_RUN_AS_NODE"
On Error GoTo 0

Set fso = CreateObject("Scripting.FileSystemObject")
projectDir = fso.GetParentFolderName(WScript.ScriptFullName)
electronExe = projectDir & "\node_modules\electron\dist\electron.exe"

shell.CurrentDirectory = projectDir
' 0 = hidden window (no black terminal popup), False = run completely detached
shell.Run """" & electronExe & """ """ & projectDir & """", 0, False
