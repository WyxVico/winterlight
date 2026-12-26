scene.dataset.theme=config.theme;
$('wish').textContent=config.message;
$('wish').hidden=!config.message.trim();
$('recipient').textContent=address(config.name.trim());
$('signoff').hidden=!(config.name||config.avatar);
if(config.avatar){$('portrait').src=config.avatar;$('portrait').hidden=false;}
