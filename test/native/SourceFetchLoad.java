import tv.langa.app.LibraryServer;
import android.content.Context;
import com.sun.net.httpserver.HttpServer;
import com.sun.net.httpserver.HttpExchange;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import java.util.zip.GZIPOutputStream;
// /api/source-fetch do APK sob carga, com origem fictícia local: simultâneos, arquivos grandes, origem lenta, chunked e gzip.
// Uso: java -Xmx<heap> SourceFetchLoad [cenário...]  (a b c d). Saída: uma linha por caso, "OK" ou "FALHA".
public class SourceFetchLoad{
 static String cookie;
 static final String LINE="Série Fictícia Número\t2020\t0\t12\tdub=0:episodio/ação\n";
 static final byte[] UNIT=LINE.getBytes(StandardCharsets.UTF_8);
 static long size(int mb){long n=mb*1048576L;return n-n%UNIT.length;}
 static void write(OutputStream o,long len)throws IOException{byte[] block=new byte[UNIT.length*1000];for(int i=0;i<block.length;i++)block[i]=UNIT[i%UNIT.length];for(long left=len;left>0;){int n=(int)Math.min(block.length,left);o.write(block,0,n);left-=n;}}
 static long crc(long len)throws IOException{java.util.zip.CRC32 c=new java.util.zip.CRC32();write(new OutputStream(){public void write(int b){c.update(b);}public void write(byte[] b,int o,int n){c.update(b,o,n);}},len);return c.getValue();}
 static Map<String,String> query(HttpExchange x){Map<String,String> q=new HashMap<>();String raw=x.getRequestURI().getRawQuery();if(raw!=null)for(String p:raw.split("&")){String[] kv=p.split("=",2);q.put(kv[0],kv.length>1?kv[1]:"");}return q;}
 static void origin(HttpServer list){
  list.createContext("/small",x->{try{Thread.sleep(Integer.parseInt(query(x).getOrDefault("ms","300")));}catch(InterruptedException e){}byte[] b=("ok "+x.getRequestURI().getQuery()+"\n").getBytes(StandardCharsets.UTF_8);x.sendResponseHeaders(200,b.length);x.getResponseBody().write(b);x.close();});
  list.createContext("/big",x->{long n=size(Integer.parseInt(query(x).get("mb")));x.sendResponseHeaders(200,n);try(OutputStream o=x.getResponseBody()){write(o,n);}});
  list.createContext("/slow",x->{int secs=Integer.parseInt(query(x).get("s"));x.sendResponseHeaders(200,0);try(OutputStream o=x.getResponseBody()){for(int i=0;i<secs;i++){o.write(LINE.getBytes(StandardCharsets.UTF_8));o.flush();try{Thread.sleep(1000);}catch(InterruptedException e){}}}});
  list.createContext("/chunked",x->{x.sendResponseHeaders(200,0);try(OutputStream o=x.getResponseBody()){write(o,size(Integer.parseInt(query(x).getOrDefault("mb","5"))));}});
  // Anuncia ~11 MB, manda 3 MB e fecha.
  list.createContext("/cut",x->{x.sendResponseHeaders(200,11L*1048576);OutputStream o=x.getResponseBody();write(o,size(3));o.flush();x.close();});
  list.createContext("/nolength",x->{x.getResponseHeaders().set("Connection","close");x.sendResponseHeaders(200,0);try(OutputStream o=x.getResponseBody()){write(o,size(5));}});
  // gzip sem o cliente pedir (servidores mal configurados) e gzip só quando pedido.
  list.createContext("/gzip",x->{boolean always=query(x).containsKey("always");String accept=String.valueOf(x.getRequestHeaders().getFirst("Accept-Encoding"));boolean zip=always||accept.contains("gzip");if(zip)x.getResponseHeaders().set("Content-Encoding","gzip");x.sendResponseHeaders(200,0);try(OutputStream raw=x.getResponseBody();OutputStream o=zip?new GZIPOutputStream(raw):raw){write(o,size(5));}});
 }
 static long[] fetch(String base,String url,int[] status,StringBuilder text)throws Exception{HttpURLConnection c=(HttpURLConnection)new URL(base+"/api/source-fetch?url="+URLEncoder.encode(url,"UTF-8")).openConnection();c.setRequestProperty("Cookie",cookie);c.setReadTimeout(120000);status[0]=c.getResponseCode();InputStream in=status[0]<400?c.getInputStream():c.getErrorStream();java.util.zip.CRC32 sum=new java.util.zip.CRC32();long total=0;try(InputStream body=in){if(body!=null){byte[] b=new byte[65536];int n;while((n=body.read(b))!=-1){if(total<200&&text!=null)text.append(new String(b,0,Math.min(n,200),StandardCharsets.UTF_8));sum.update(b,0,n);total+=n;}}}finally{c.disconnect();}return new long[]{total,sum.getValue()};}
 static int failures=0;
 static void check(String name,boolean ok,String detail){System.out.println((ok?"OK    ":"FALHA ")+name+(detail.isEmpty()?"":" · "+detail));if(!ok)failures++;}
 static void same(String name,String base,String url,long len){long t=System.currentTimeMillis();int[] st=new int[1];StringBuilder head=new StringBuilder();try{long[] got=fetch(base,url,st,head);boolean ok=st[0]==200&&got[0]==len&&got[1]==crc(len);check(name,ok,"HTTP "+st[0]+" · "+got[0]+"/"+len+" bytes · "+(System.currentTimeMillis()-t)/1000+" s"+(ok?"":" · "+head.toString().replaceAll("https?://\\S+","[fonte]").replaceAll("[^\\p{Print}]","?").substring(0,Math.min(120,head.length()))));}catch(Exception e){check(name,false,e.getClass().getSimpleName()+": "+String.valueOf(e.getMessage()).replaceAll("https?://\\S+","[fonte]"));}}
 public static void main(String[] args){try{run(args.length==0?new String[]{"a","b","c","d"}:args);}catch(Throwable e){e.printStackTrace();System.exit(2);}System.exit(failures==0?0:1);}
 static void run(String[] which)throws Exception{
  HttpServer list=HttpServer.create(new InetSocketAddress("127.0.0.1",0),200);list.setExecutor(Executors.newCachedThreadPool());origin(list);list.start();
  String host="http://127.0.0.1:"+list.getAddress().getPort();
  LibraryServer server=new LibraryServer(new Context());String base=server.origin();
  HttpURLConnection home=(HttpURLConnection)new URL(base+"/").openConnection();home.getResponseCode();cookie=home.getHeaderField("Set-Cookie").split(";")[0];home.disconnect();
  Set<String> run=new HashSet<>(Arrays.asList(which));
  if(run.contains("a"))for(int n:new int[]{8,16,32,64}){ExecutorService pool=Executors.newFixedThreadPool(n);List<Future<String>> all=new ArrayList<>();long t=System.currentTimeMillis();
   for(int i=0;i<n;i++){final int k=i;all.add(pool.submit(()->{int[] st=new int[1];try{StringBuilder head=new StringBuilder();fetch(base,host+"/small?ms=2000&n="+k,st,head);return st[0]==200&&head.toString().startsWith("ok ")?"":"HTTP "+st[0];}catch(Exception e){return e.getClass().getSimpleName()+": "+e.getMessage();}}));}
   int bad=0;String why="";for(Future<String> f:all){String r=f.get();if(!r.isEmpty()){bad++;why=r;}}pool.shutdown();check("a) "+n+" simultâneos (origem 2 s)",bad==0,(n-bad)+"/"+n+" ok · "+(System.currentTimeMillis()-t)/1000+" s"+(why.isEmpty()?"":" · "+why));}
  if(run.contains("b"))for(int mb:new int[]{5,20,39})same("b) arquivo de "+mb+" MB",base,host+"/big?mb="+mb,size(mb));
  if(run.contains("b")){ExecutorService pool=Executors.newFixedThreadPool(4);List<Future<?>> all=new ArrayList<>();for(int i=0;i<4;i++)all.add(pool.submit(()->same("b) 4 simultâneos de 20 MB (como a importação)",base,host+"/big?mb=20",size(20))));for(Future<?> f:all)f.get();pool.shutdown();}
  if(run.contains("c"))for(int s:new int[]{20,35}){same("c) origem lenta, pedaços por "+s+" s",base,host+"/slow?s="+s,(long)UNIT.length*s);}
  if(run.contains("d")){same("d) chunked sem Content-Length",base,host+"/chunked?mb=5",size(5));same("d) sem Content-Length, fecha a conexão",base,host+"/nolength",size(5));same("d) gzip quando pedido",base,host+"/gzip",size(5));same("d) gzip sem pedir",base,host+"/gzip?always=1",size(5));}
  if(run.contains("e")){int[] st=new int[1];StringBuilder head=new StringBuilder();String r;try{long[] got=fetch(base,host+"/cut",st,head);r="HTTP "+st[0]+" · "+got[0]+" bytes";check("e) origem anuncia 11 MB e cai com 3 MB: motor B vê erro",st[0]!=200,r+" (arquivo cortado entregue como completo)");}catch(Exception e){check("e) origem anuncia 11 MB e cai com 3 MB: motor B vê erro",true,e.getClass().getSimpleName());}
   String fake="nao-existe.example.invalid";head.setLength(0);try{fetch(base,"http://"+fake+"/lista.txt",st,head);}catch(Exception e){}check("e) host inexistente não aparece no erro",st[0]==502&&!head.toString().contains("nao-existe")&&head.toString().contains("\"kind\""),"HTTP "+st[0]+" · "+head.toString().replace(fake,"<host>"));}
  list.stop(0);
 }
}
