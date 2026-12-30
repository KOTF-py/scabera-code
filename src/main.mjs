import {app,BrowserWindow,safeStorage,ipcMain,session,Menu,clipboard,dialog,nativeImage,shell} from 'electron'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {configureClaudeUsage} from './integrations.mjs'
import {reviewHandler} from './model-memory.mjs'
import {engine} from './engine.mjs'
import {createHostClient} from './host-client.mjs'
import {setStudioKey} from './providers/unsloth.mjs'
import {openDesktopHistory} from './protected-history.mjs'
import {readFileSync} from 'node:fs'
const mac=process.platform==='darwin'
const name='Scabera Code'
app.setName(name)
if(process.platform==='win32')app.setAppUserModelId('com.scabera.code.personal')
// Keep the original profile directory so existing protected history stays accessible.
if(!app.commandLine.hasSwitch('user-data-dir'))app.setPath('userData',join(app.getPath('appData'),name+' Personal'))
if(!app.requestSingleInstanceLock())app.quit()
else {
  let win,desk
  app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.show();win.focus()}})
  app.whenReady().then(async()=>{
    Menu.setApplicationMenu(mac?Menu.buildFromTemplate([
      {role:'appMenu'},
      {role:'editMenu'},
      {label:'Window',submenu:[{role:'minimize'},{role:'zoom'},{role:'togglefullscreen'},{role:'close'}]}
    ]):null)
    session.defaultSession.setPermissionRequestHandler((_w,_p,cb)=>cb(false))
    session.defaultSession.setPermissionCheckHandler(()=>false)
    const page=join(__dirname,'index.html')
    const profile=app.getPath('userData')
    configureClaudeUsage(profile)
    const db=await openDesktopHistory(profile,safeStorage)
    win=new BrowserWindow({width:1320,height:875,minWidth:690,minHeight:520,show:false,
      title:name,backgroundColor:'#fcfbf8',...(mac?{titleBarStyle:'default'}:{
        titleBarStyle:'hidden',titleBarOverlay:{color:'#00000000',symbolColor:'#393f35',height:42}}),
      icon:nativeImage.createFromPath(join(__dirname,'icon.png')),
      webPreferences:{preload:join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,webviewTag:false}})
    win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
    win.webContents.on('will-navigate',e=>e.preventDefault())
    const base=app.commandLine.hasSwitch('user-data-dir')?
      join(app.getPath('userData'),process.argv.includes('--relay-test')?'..':'.'):((!mac&&process.env.LOCALAPPDATA)||app.getPath('appData'))
    const host=createHostClient({entry:join(__dirname,'local-host.cjs'),dir:join(base,'Scabera Personal','runtime'),notify:state=>desk?.runtimeChanged(state)})
    desk=engine(db,e=>{if(win&&!win.isDestroyed())win.webContents.send('event',e)},{host})
    const on=(key,f)=>ipcMain.handle(key,(e,...args)=>{
      if(e.sender!==win.webContents||e.senderFrame!==win.webContents.mainFrame||e.senderFrame.url!==pathToFileURL(page).href)throw Error('Untrusted request.')
      return f(...args)
    })
    on('theme',dark=>{
      if(typeof dark!=='boolean')throw Error('Choose a light or dark theme.')
      win.setBackgroundColor(dark?'#1b1e1b':'#fcfbf8')
      if(!mac)win.setTitleBarOverlay({color:'#00000000',symbolColor:dark?'#e1e8dc':'#393f35',height:42})
    })
    on('editionDocuments',()=>({
      product:name,version:app.getVersion(),personal:true,
      license:readFileSync(join(__dirname,'LICENSE'),'utf8'),
      scope:readFileSync(join(__dirname,'SOURCE-SCOPE.md'),'utf8'),
      notices:readFileSync(join(__dirname,'THIRD_PARTY_NOTICES.md'),'utf8')
    }))
    let backingUp=false
    win.on('close',event=>{if(backingUp)event.preventDefault()})
    on('backup',async()=>{
      if(backingUp||!db.protectedHistory)throw Error('Protected history unavailable or already copying.')
      backingUp=true
      try{
        const answer=await dialog.showOpenDialog(win,{title:'Choose a private backup folder',properties:['openDirectory','createDirectory']})
        if(answer.canceled||!answer.filePaths[0])return null
        return await db.backup(profile,answer.filePaths[0])
      }finally{backingUp=false}
    })
    const review=reviewHandler(db,desk)
    on('checkSolutions',review('checkSolutions'))
    on('rateReply',review('rateReply'))
    on('resetScores',review('resetScores'))
    on('open',id=>desk.view(id))
    on('setCloudEnabled',enabled=>desk.setCloudEnabled(enabled))
    on('probe',id=>desk.check(id))
    on('refreshUsage',id=>desk.refreshUsage(id))
    on('openClaudeUsage',()=>shell.openExternal('https://claude.ai/settings/usage'))
    on('loadModel',id=>desk.loadModel(id))
    on('cancelLoad',()=>desk.cancelLoad())
    on('unloadModel',()=>desk.unloadModel())
    on('studioKey',async key=>{
      setStudioKey(key)
      await desk.check('unsloth')
    })
    on('send',data=>desk.start(data))
    on('stop',()=>desk.stop())
    on('copy',text=>{if(typeof text==='string')clipboard.writeText(text)})
    on('rename',(id,title)=>desk.rename(id,title))
    on('remove',async id=>{
      const res=await dialog.showMessageBox(win,{type:'question',buttons:['Cancel','Delete chat'],defaultId:0,cancelId:0,
        message:'Delete this conversation from Scabera Code?',detail:'This removes the saved local messages. Provider records are separate.'})
      return res.response===1?desk.remove(id):null
    })
    win.on('closed',()=>{desk.close();win=null;app.quit()})
    win.webContents.on('before-input-event',(event,input)=>{
      if(((mac?input.meta:input.control)&&input.key.toLowerCase()==='r')||input.key==='F5')event.preventDefault()
    })
    await win.loadFile(page)
    if(!process.argv.includes('--relay-test'))win.show()
  }).catch(err=>{
    if(process.argv.includes('--relay-test'))console.error(err)
    else dialog.showErrorBox(name+' could not open','Window startup or protected storage failed. Use the original '+(mac?'Mac account with its unlocked login Keychain':'Windows account')+' and app profile, and check free disk space. Keep the existing profile and backup files for recovery.')
    app.exit(1)
  })
}
