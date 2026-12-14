"""Map every inventory row to a design surface without changing the app."""
from pathlib import Path
import re

root=Path(__file__).resolve().parent
source=(root.parent/'inventario.md').read_text(encoding='utf-8')
defaults={
 1:'tv-minhas-listas; tv-adicionar-m3u/xtream/url; boas-vindas',
 2:'tv-perfis; tv-perfil-criar-editar',3:'tv-controle-parental; tv-perfis',
 4:'rail da TV, tabbar do celular, Configurações; DESIGN.md § Grade espacial',
 5:'tv-inicio; tv-boas-vindas',6:'tv-ao-vivo; tv-guia',
 7:'tv-filmes; tv-series; tv-radios; tv-detalhe-episodios',
 8:'tv-favoritos; tv-detalhe-episodios; tv-player; tv-inicio',
 9:'tv-busca-teclado; celular-busca',10:'tv-player; tv-detalhe-episodios',
 11:'tv-atualizacoes; tv-configuracoes',12:'tv-apoiar; tv-configuracoes',
 13:'computador-downloads (site); janela Plataformas nos shells A',
 14:'tv-configuracoes; computador-configuracoes; celular-configuracoes',
 15:'DESIGN.md § Grade espacial e § Teclado da TV; ROKU-SCENEGRAPH.md',
 16:'DESIGN.md § Componentes e estados; estados de biblioteca vazia',
}
specific={
 '1.15':'Minhas listas > Addons (somente Windows)',
 '1.16':'Ao vivo > Guia > Importar XMLTV (somente Windows)',
 '2.4':'tv-perfil-criar-editar > Remover, confirmação (somente motor A)',
 '4.4':'computador-downloads (somente site)',
 '4.12':'tv-apoiar; ilha de apoio discreta em telas compatíveis',
 '5.3':'computador-inicio > Continuar assistindo > Remover do histórico (site)',
 '6.3':'tv-guia quando há EPG; importar XMLTV apenas Windows',
 '7.6':'Catálogo Roku > escolher letra / próxima página',
 '9.2':'Busca > atalho / no Windows',
 '9.6':'Busca Roku > Buscar nesta seleção',
 '10.2':'Player > Escolha uma fonte (somente motor A)',
 '10.8':'Player > Tela cheia (somente web/Windows/celular)',
 '10.9':'Player > volume/silenciar (somente web/Windows/celular)',
 '10.10':'Player > Legendas apenas nos shells que as suportam',
 '10.12':'Configurações > Reprodução automática (motor A)',
 '10.16':'Estado de carregamento/erro do Player; proxy é infraestrutura',
 '12.2':'Apoiar > Copiar Pix (somente fora da TV)',
 '13.1':'computador-downloads (somente site)',
 '13.2':'computador-downloads > Código Downloader (site)',
 '13.3':'computador-downloads > progresso e retomada (site)',
 '13.4':'computador-downloads > Instalar como app / iPhone (site)',
 '13.5':'Janela Plataformas (Windows e Android celular)',
 '14.3':'Configurações > Modo TV (motor A)',
 '14.4':'Configurações > Movimento reduzido (chave só Roku; web segue sistema)',
 '14.5':'Não existe na 1.5.0; não desenhar controle de tamanho de texto',
 '14.6':'Configurações > Ajuda de atalhos (Windows)',
 '14.7':'Configurações > atalhos para Séries, Rádios, Guia, Listas (motor A)',
 '16.1':'Boas-vindas/erro de rede > funcionamento offline onde suportado',
 '16.2':'tv-boas-vindas > nenhuma fonte pré-configurada',
}
rows=[]
for line in source.splitlines():
    m=re.match(r'^\| (\d+)\.(\d+) \| ([^|]+) \|',line)
    if not m: continue
    key=f'{m.group(1)}.{m.group(2)}'; feature=m.group(3).strip()
    where=specific.get(key,defaults[int(m.group(1))])
    rows.append((key,feature,where))
out=['# Cobertura do inventário · LangaTV 1.5.1','',f'**{len(rows)} funções mapeadas.** A coluna “Lugar no design” descreve tela, estado ou comportamento, respeitando a disponibilidade por aparelho indicada no inventário original. Uma tela no HTML não implica que a função já exista em todos os shells.','', '| ID | Função do inventário | Lugar no design |','| --- | --- | --- |']
for key,feature,where in rows:
    out.append(f'| {key} | {feature.replace("|","/")} | {where} |')
out += ['','**Regra para implementação:** preservar os 123 itens nos aparelhos em que já existem. Itens marcados “—” no inventário não viram botões inertes; qualquer expansão de capacidade exige escopo próprio. Para os itens técnicos sem controle visível, a tela de estado correspondente e o comportamento descrito no `DESIGN.md` são o ponto de verificação.']
(root/'COBERTURA.md').write_text('\n'.join(out)+'\n',encoding='utf-8')
print(f'{len(rows)} funções mapeadas')
