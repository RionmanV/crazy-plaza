# Crazy Plaza 관리자 프로그램 (관리자.cmd로 실행).
# 회원(게스트 제외)의 골드·무기·스킬·장비를 보고 고치고, 전체 목록에서 골라 여러 회원에게 한 번에 줍니다.
# NPC 탭에서 광장의 NPC를 만들고 고치고 지웁니다 (외모·위치·성향·체력·무기·대사·퀘스트).
# 운영 서버에는 배포 키(~/.ssh/crazy-plaza-deploy)로 SSH 터널을 열어 서버 안의 관리자 API(127.0.0.1:8090)에
# 붙습니다. 그 API는 인터넷에 열려 있지 않고, 바꾼 내용은 모두 서버의 admin_log에 남습니다.
# -Local: 이 PC에서 띄운 시험 서버(127.0.0.1:8090)에 붙습니다.  -CheckUi: 창을 띄우지 않고 화면 정의만 검사합니다.
param([switch]$Local, [switch]$CheckUi)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase, System.Xml

$Root = Split-Path -Parent $PSScriptRoot
$Server = 'ubuntu@15.164.9.105'
$KeyFile = Join-Path $HOME '.ssh\crazy-plaza-deploy'
$KnownHosts = Join-Path $Root 'deploy\known_hosts'
$script:Base = $null
$script:Tunnel = $null
$script:Catalog = $null
$script:Current = $null
$script:Original = @{}

# ---------- 서버와 주고받기 ----------
$Errors = @{
 'No such member' = '그런 회원이 없어요 (게스트는 다룰 수 없어요).'
 'Invalid amount' = '금액이 올바르지 않아요.'
 'Gold out of range' = '골드는 0 ~ 1,000,000,000,000 사이여야 해요.'
 'Invalid nickname' = '닉네임은 한글·영문·숫자·_ 2~12자예요.'
 'Nickname taken' = '이미 다른 회원이 쓰는 닉네임이에요.'
 'Invalid count' = '개수가 올바르지 않아요.'
 'Unknown weapon' = '없는 무기예요.'
 'Choose members' = '회원을 먼저 고르세요.'
 'Forbidden' = '관리자 API가 요청을 거절했어요.'
 'Failed' = '서버에서 처리하지 못했어요.'
}
function Get-ErrorText($message, $code) {
 if (-not $message) { return "서버 오류 ($code)" }
 if ($Errors.ContainsKey($message)) { return $Errors[$message] }
 if ($message -like 'Not allowed*') { return '이 회원에게는 할 수 없어요. (리펄서는 지정된 계정 전용, 맨주먹은 뺄 수 없음)' }
 return $message
}
function Invoke-Admin([string]$Method, [string]$Path, $Body = $null) {
 $request = [Net.HttpWebRequest]::Create($script:Base + $Path)
 $request.Method = $Method
 $request.Proxy = $null
 $request.Timeout = 15000
 $request.Headers.Add('X-Admin', '1')
 if ($Body -is [IO.FileInfo]) {
  if ($Body.Length -gt 16MB) { throw 'MP3 파일은 16MB까지 올릴 수 있어요.' }
  $request.ContentType = 'audio/mpeg'
  $request.ContentLength = $Body.Length
  $request.Timeout = 90000
  $request.ReadWriteTimeout = 90000
  $file = $Body.OpenRead()
  try {
   $stream = $request.GetRequestStream()
   try { $file.CopyTo($stream) } finally { $stream.Dispose() }
  } finally { $file.Dispose() }
 } elseif ($null -ne $Body) {
  $bytes = [Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject $Body -Depth 6 -Compress))
  $request.ContentType = 'application/json; charset=utf-8'
  $request.ContentLength = $bytes.Length
  $stream = $request.GetRequestStream(); $stream.Write($bytes, 0, $bytes.Length); $stream.Close()
 }
 try { $response = $request.GetResponse() }
 catch {
  $e = $_.Exception
  while ($e -and -not ($e -is [Net.WebException])) { $e = $e.InnerException }
  if (-not $e -or -not $e.Response) { throw "관리자 API에 연결할 수 없어요. 다시 연결해 보세요." }
  $response = $e.Response
 }
 $reader = New-Object IO.StreamReader($response.GetResponseStream(), [Text.Encoding]::UTF8)
 $text = $reader.ReadToEnd(); $reader.Close()
 $code = [int]$response.StatusCode; $response.Close()
 $data = $null
 if ($text) { $data = $text | ConvertFrom-Json }
 if ($code -ge 400) { throw (Get-ErrorText $data.error $code) }
 return $data
}
function Get-FreePort {
 $listener = New-Object Net.Sockets.TcpListener([Net.IPAddress]::Loopback, 0)
 $listener.Start(); $port = $listener.LocalEndpoint.Port; $listener.Stop()
 return $port
}
function Stop-Tunnel {
 if ($script:Tunnel -and -not $script:Tunnel.HasExited) { try { $script:Tunnel.Kill() } catch {} }
 $script:Tunnel = $null
}
function Connect-Server([bool]$production) {
 Stop-Tunnel
 if (-not $production) { $script:Base = 'http://127.0.0.1:8090'; [void](Invoke-Admin GET '/health'); return }
 if (-not (Test-Path $KeyFile)) { throw "배포 키가 없어요: $KeyFile" }
 $port = Get-FreePort
 # ssh는 UserKnownHostsFile 값을 빈칸에서 나눠 읽어요("Crazy Plaza" 폴더). 빈칸 없는 임시 경로로 복사해 씁니다.
 $hosts = Join-Path ([IO.Path]::GetTempPath()) 'crazy-plaza-known_hosts'
 Copy-Item -LiteralPath $KnownHosts -Destination $hosts -Force
 if ($hosts -match '\s') { throw "임시 폴더 경로에 빈칸이 있어 SSH를 열 수 없어요: $hosts" }
 $arguments = "-N -T -L ${port}:127.0.0.1:8090 -i `"$KeyFile`" -o UserKnownHostsFile=$hosts -o StrictHostKeyChecking=yes " +
  "-o BatchMode=yes -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 -o ConnectTimeout=10 $Server"
 $script:Tunnel = Start-Process ssh -ArgumentList $arguments -WindowStyle Hidden -PassThru
 $script:Base = "http://127.0.0.1:$port"
 for ($i = 0; $i -lt 40; $i++) {
  Start-Sleep -Milliseconds 300
  if ($script:Tunnel.HasExited) { throw '운영 서버에 SSH로 접속하지 못했어요. (키·인터넷 확인)' }
  try { [void](Invoke-Admin GET '/health'); return } catch {}
 }
 Stop-Tunnel
 throw '운영 서버의 관리자 API가 응답하지 않아요. (서버에 새 버전이 배포됐는지 확인)'
}

# ---------- 화면 ----------
[xml]$Xaml = @'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Title="Crazy Plaza 관리자" Width="1240" Height="800" MinWidth="980" MinHeight="600"
        WindowStartupLocation="CenterScreen" FontFamily="Malgun Gothic" FontSize="13" Background="#F4F1EA">
 <Window.Resources>
  <Style TargetType="Button">
   <Setter Property="Padding" Value="12,5"/>
   <Setter Property="Margin" Value="0,0,6,0"/>
   <Setter Property="Background" Value="#FFFFFF"/>
   <Setter Property="BorderBrush" Value="#B9B2A3"/>
  </Style>
  <Style x:Key="Main" TargetType="Button" BasedOn="{StaticResource {x:Type Button}}">
   <Setter Property="Background" Value="#2F9C95"/>
   <Setter Property="Foreground" Value="White"/>
   <Setter Property="BorderBrush" Value="#267F79"/>
   <Setter Property="FontWeight" Value="SemiBold"/>
  </Style>
  <Style TargetType="TextBox"><Setter Property="Padding" Value="4,3"/></Style>
  <Style TargetType="GroupBox">
   <Setter Property="Margin" Value="0,0,0,10"/>
   <Setter Property="Padding" Value="8"/>
   <Setter Property="BorderBrush" Value="#D8D1C2"/>
   <Setter Property="Background" Value="#FFFFFF"/>
  </Style>
 </Window.Resources>
 <DockPanel Margin="12">
  <Border DockPanel.Dock="Top" Background="#3C5A48" CornerRadius="6" Padding="12,8" Margin="0,0,0,10">
   <DockPanel>
    <TextBlock Text="🦆 Crazy Plaza 관리자" Foreground="White" FontSize="18" FontWeight="Bold" VerticalAlignment="Center" Margin="0,0,20,0"/>
    <ComboBox x:Name="Target" Width="220" VerticalAlignment="Center" Margin="0,0,8,0">
     <ComboBoxItem Content="운영 서버 (crazyplaza.kro.kr)"/>
     <ComboBoxItem Content="이 PC 시험 서버 (127.0.0.1:8090)"/>
    </ComboBox>
    <CheckBox x:Name="LockBox" DockPanel.Dock="Right" Content="lock" Foreground="White" VerticalAlignment="Center" IsEnabled="False"
              ToolTip="광장 입장 잠금 (/lock과 같음): 켜면 지금 광장에 있는 계정만 들어올 수 있어요"/>
    <Button x:Name="ConnectButton" Content="연결" Style="{StaticResource Main}"/>
    <Button x:Name="RefreshButton" Content="⟳ 새로고침" Margin="6,0,0,0" IsEnabled="False" ToolTip="회원·아이템 목록·고른 회원·기록·잠금 상태를 다시 불러와요 (F5)"/>
    <TextBlock x:Name="Status" Foreground="#FFF3D6" VerticalAlignment="Center" Margin="10,0,0,0" TextTrimming="CharacterEllipsis"/>
   </DockPanel>
  </Border>
  <Grid>
   <Grid.ColumnDefinitions>
    <ColumnDefinition Width="470"/>
    <ColumnDefinition Width="10"/>
    <ColumnDefinition Width="*"/>
   </Grid.ColumnDefinitions>
   <!-- 회원 목록 -->
   <GroupBox Grid.Column="0" Header="회원 (게스트 제외) — Ctrl/Shift로 여러 명 선택" Margin="0">
    <DockPanel>
     <DockPanel DockPanel.Dock="Top" Margin="0,0,0,8">
      <Button x:Name="SearchButton" DockPanel.Dock="Right" Content="검색" Margin="6,0,0,0"/>
      <TextBox x:Name="SearchBox" ToolTip="닉네임·이름·이메일 일부"/>
     </DockPanel>
     <TextBlock x:Name="SelectedInfo" DockPanel.Dock="Bottom" Margin="0,8,0,0" Foreground="#6B6458"/>
     <ListView x:Name="Members" SelectionMode="Extended">
      <!-- 이메일이 칸보다 길면 줄에 마우스를 올려 전체를 봐요 (회원 가방 탭에도 전체가 나와요). -->
      <ListView.ItemContainerStyle>
       <Style TargetType="ListViewItem"><Setter Property="ToolTip" Value="{Binding Email}"/></Style>
      </ListView.ItemContainerStyle>
      <ListView.View>
       <GridView>
        <GridViewColumn Header="" Width="28" DisplayMemberBinding="{Binding Online}"/>
        <GridViewColumn Header="명단" Width="38" DisplayMemberBinding="{Binding Listed}"/>
        <GridViewColumn Header="닉네임" Width="95" DisplayMemberBinding="{Binding Nickname}"/>
        <GridViewColumn Header="구글 이름" Width="80" DisplayMemberBinding="{Binding Name}"/>
        <GridViewColumn Header="골드" Width="80" DisplayMemberBinding="{Binding GoldText}"/>
        <GridViewColumn Header="이메일" Width="112" DisplayMemberBinding="{Binding Email}"/>
       </GridView>
      </ListView.View>
     </ListView>
    </DockPanel>
   </GroupBox>
   <TabControl x:Name="Tabs" Grid.Column="2" Padding="10">
    <!-- 한 회원의 가방 -->
    <TabItem Header="  회원 가방  ">
     <ScrollViewer VerticalScrollBarVisibility="Auto">
      <StackPanel>
       <TextBlock x:Name="MemberTitle" FontSize="17" FontWeight="Bold" Text="왼쪽에서 회원을 고르세요" Margin="0,0,0,10"/>
       <GroupBox Header="계정 — 이메일은 끝까지 보이고, 골라서 복사할 수 있어요">
        <StackPanel>
         <DockPanel>
          <Button x:Name="MemberDelete" DockPanel.Dock="Right" Content="계정 삭제…" Margin="6,0,0,0" Foreground="#B3261E" BorderBrush="#D9A39E" IsEnabled="False"/>
          <Button x:Name="EmailCopy" DockPanel.Dock="Right" Content="이메일 복사" Margin="6,0,0,0" IsEnabled="False"/>
          <TextBox x:Name="MemberEmail" IsReadOnly="True" BorderThickness="0" Background="Transparent" FontSize="14" VerticalAlignment="Center"/>
         </DockPanel>
         <TextBlock x:Name="MemberInfo" Foreground="#6B6458" Margin="4,4,0,0" TextWrapping="Wrap"/>
        </StackPanel>
       </GroupBox>
       <GroupBox Header="닉네임 — 한글·영문·숫자·_ 2~12자, 다른 회원과 겹치면 안 돼요">
        <StackPanel Orientation="Horizontal">
         <TextBox x:Name="NickBox" Width="180" MaxLength="12" Margin="0,0,8,0"/>
         <Button x:Name="NickSave" Content="닉네임 바꾸기"/>
        </StackPanel>
       </GroupBox>
       <GroupBox Header="골드">
        <StackPanel Orientation="Horizontal">
         <TextBlock x:Name="GoldNow" FontSize="16" FontWeight="Bold" Foreground="#B8860B" VerticalAlignment="Center" MinWidth="140"/>
         <TextBox x:Name="GoldBox" Width="130" Margin="10,0,8,0" ToolTip="숫자만 (예: 5000)"/>
         <Button x:Name="GoldSet" Content="이 금액으로 정하기"/>
         <Button x:Name="GoldAdd" Content="더하기"/>
         <Button x:Name="GoldTake" Content="빼기"/>
        </StackPanel>
       </GroupBox>
       <GroupBox Header="무기 — 가진 무기만 보여요. 별·개수를 고치고 [변경 저장], 새 무기는 [+ 무기 추가]">
        <StackPanel>
         <DataGrid x:Name="Weapons" AutoGenerateColumns="False" CanUserAddRows="False" CanUserDeleteRows="False"
                   HeadersVisibility="Column" GridLinesVisibility="Horizontal" Height="150" SelectionMode="Single">
          <DataGrid.Columns>
           <DataGridTextColumn Header="무기" Binding="{Binding Name}" IsReadOnly="True" Width="*"/>
           <DataGridTextColumn Header="별 단계" Binding="{Binding Stars}" Width="90"/>
           <DataGridTextColumn Header="최대 별" Binding="{Binding Max}" IsReadOnly="True" Width="70"/>
           <DataGridTextColumn Header="누적 획득" Binding="{Binding Copies}" Width="80"/>
           <DataGridTextColumn Header="상태" Binding="{Binding State}" IsReadOnly="True" Width="110"/>
          </DataGrid.Columns>
         </DataGrid>
         <StackPanel Orientation="Horizontal" Margin="0,8,0,0">
          <Button x:Name="WeaponAdd" Content="+ 무기 추가" Style="{StaticResource Main}"/>
          <Button x:Name="WeaponSave" Content="변경 저장"/>
          <Button x:Name="WeaponRemove" Content="고른 무기 빼앗기"/>
          <Button x:Name="WeaponReset" Content="되돌리기"/>
         </StackPanel>
        </StackPanel>
       </GroupBox>
       <GroupBox Header="스킬 — 가진 스킬만 보여요">
        <StackPanel>
         <DataGrid x:Name="Skills" AutoGenerateColumns="False" IsReadOnly="True" CanUserAddRows="False"
                   HeadersVisibility="Column" GridLinesVisibility="Horizontal" MaxHeight="120" MinHeight="60" SelectionMode="Extended">
          <DataGrid.Columns>
           <DataGridTextColumn Header="이름" Binding="{Binding Name}" Width="160"/>
           <DataGridTextColumn Header="설명" Binding="{Binding Detail}" Width="*"/>
          </DataGrid.Columns>
         </DataGrid>
         <TextBlock x:Name="SkillsEmpty" Text="가진 스킬이 없어요" Foreground="#9A9284" Margin="2,4,0,0" Visibility="Collapsed"/>
         <StackPanel Orientation="Horizontal" Margin="0,8,0,0">
          <Button x:Name="SkillsAdd" Content="+ 스킬 추가" Style="{StaticResource Main}"/>
          <Button x:Name="SkillsRemove" Content="고른 스킬 빼앗기"/>
         </StackPanel>
        </StackPanel>
       </GroupBox>
       <!-- 장비: 도구·모자·의상·차를 따로, 두 줄 두 칸으로 -->
       <Grid>
        <Grid.ColumnDefinitions><ColumnDefinition/><ColumnDefinition Width="8"/><ColumnDefinition/></Grid.ColumnDefinitions>
        <Grid.RowDefinitions><RowDefinition Height="Auto"/><RowDefinition Height="Auto"/></Grid.RowDefinitions>
        <GroupBox Header="도구 — 가진 것만 보여요" Grid.Column="0" Grid.Row="0">
         <StackPanel>
          <DataGrid x:Name="GearTool" AutoGenerateColumns="False" IsReadOnly="True" CanUserAddRows="False"
                    HeadersVisibility="Column" GridLinesVisibility="Horizontal" MaxHeight="110" MinHeight="44" SelectionMode="Extended">
           <DataGrid.Columns>
            <DataGridTextColumn Header="이름" Binding="{Binding Name}" Width="*"/>
           </DataGrid.Columns>
          </DataGrid>
          <TextBlock x:Name="GearToolEmpty" Text="가진 도구이(가) 없어요" Foreground="#9A9284" Margin="2,4,0,0" Visibility="Collapsed"/>
          <StackPanel Orientation="Horizontal" Margin="0,6,0,0">
           <Button x:Name="GearToolAdd" Content="+ 추가" Style="{StaticResource Main}"/>
           <Button x:Name="GearToolRemove" Content="고른 것 빼앗기"/>
          </StackPanel>
         </StackPanel>
        </GroupBox>
        <GroupBox Header="모자 — 가진 것만 보여요" Grid.Column="2" Grid.Row="0">
         <StackPanel>
          <DataGrid x:Name="GearHat" AutoGenerateColumns="False" IsReadOnly="True" CanUserAddRows="False"
                    HeadersVisibility="Column" GridLinesVisibility="Horizontal" MaxHeight="110" MinHeight="44" SelectionMode="Extended">
           <DataGrid.Columns>
            <DataGridTextColumn Header="이름" Binding="{Binding Name}" Width="*"/>
           </DataGrid.Columns>
          </DataGrid>
          <TextBlock x:Name="GearHatEmpty" Text="가진 모자이(가) 없어요" Foreground="#9A9284" Margin="2,4,0,0" Visibility="Collapsed"/>
          <StackPanel Orientation="Horizontal" Margin="0,6,0,0">
           <Button x:Name="GearHatAdd" Content="+ 추가" Style="{StaticResource Main}"/>
           <Button x:Name="GearHatRemove" Content="고른 것 빼앗기"/>
          </StackPanel>
         </StackPanel>
        </GroupBox>
        <GroupBox Header="의상 — 가진 것만 보여요" Grid.Column="0" Grid.Row="1">
         <StackPanel>
          <DataGrid x:Name="GearTop" AutoGenerateColumns="False" IsReadOnly="True" CanUserAddRows="False"
                    HeadersVisibility="Column" GridLinesVisibility="Horizontal" MaxHeight="110" MinHeight="44" SelectionMode="Extended">
           <DataGrid.Columns>
            <DataGridTextColumn Header="이름" Binding="{Binding Name}" Width="*"/>
           </DataGrid.Columns>
          </DataGrid>
          <TextBlock x:Name="GearTopEmpty" Text="가진 의상이(가) 없어요" Foreground="#9A9284" Margin="2,4,0,0" Visibility="Collapsed"/>
          <StackPanel Orientation="Horizontal" Margin="0,6,0,0">
           <Button x:Name="GearTopAdd" Content="+ 추가" Style="{StaticResource Main}"/>
           <Button x:Name="GearTopRemove" Content="고른 것 빼앗기"/>
          </StackPanel>
         </StackPanel>
        </GroupBox>
        <GroupBox Header="차 — 가진 것만 보여요" Grid.Column="2" Grid.Row="1">
         <StackPanel>
          <DataGrid x:Name="GearCar" AutoGenerateColumns="False" IsReadOnly="True" CanUserAddRows="False"
                    HeadersVisibility="Column" GridLinesVisibility="Horizontal" MaxHeight="110" MinHeight="44" SelectionMode="Extended">
           <DataGrid.Columns>
            <DataGridTextColumn Header="이름" Binding="{Binding Name}" Width="*"/>
           </DataGrid.Columns>
          </DataGrid>
          <TextBlock x:Name="GearCarEmpty" Text="가진 차이(가) 없어요" Foreground="#9A9284" Margin="2,4,0,0" Visibility="Collapsed"/>
          <StackPanel Orientation="Horizontal" Margin="0,6,0,0">
           <Button x:Name="GearCarAdd" Content="+ 추가" Style="{StaticResource Main}"/>
           <Button x:Name="GearCarRemove" Content="고른 것 빼앗기"/>
          </StackPanel>
         </StackPanel>
        </GroupBox>
       </Grid>
      </StackPanel>
     </ScrollViewer>
    </TabItem>
    <!-- 전체 목록에서 골라 여러 명에게 주기 -->
    <TabItem Header="  전체 목록 · 주기  ">
     <DockPanel>
      <TextBlock DockPanel.Dock="Top" TextWrapping="Wrap" Foreground="#6B6458" Margin="0,0,0,8"
                 Text="게임에 있는 모든 무기·스킬·장비예요. 하나를 고르고 개수를 정한 뒤, 왼쪽에서 고른 회원 모두에게 줍니다."/>
      <Border DockPanel.Dock="Bottom" Background="#FFFFFF" BorderBrush="#D8D1C2" BorderThickness="1" Padding="10" Margin="0,10,0,0">
       <StackPanel Orientation="Horizontal">
        <TextBlock Text="개수 / 금액" VerticalAlignment="Center" Margin="0,0,8,0"/>
        <TextBox x:Name="GiveCount" Width="110" Text="1" Margin="0,0,10,0"/>
        <Button x:Name="GiveButton" Content="고른 회원에게 주기" Style="{StaticResource Main}"/>
        <TextBlock x:Name="GiveInfo" VerticalAlignment="Center" Foreground="#6B6458" Margin="6,0,0,0"/>
       </StackPanel>
      </Border>
      <DataGrid x:Name="CatalogGrid" AutoGenerateColumns="False" IsReadOnly="True" HeadersVisibility="Column"
                GridLinesVisibility="Horizontal" SelectionMode="Single">
       <DataGrid.Columns>
        <DataGridTextColumn Header="종류" Binding="{Binding Kind}" Width="80"/>
        <DataGridTextColumn Header="이름" Binding="{Binding Name}" Width="150"/>
        <DataGridTextColumn Header="코드" Binding="{Binding Id}" Width="100"/>
        <DataGridTextColumn Header="설명" Binding="{Binding Detail}" Width="*"/>
       </DataGrid.Columns>
      </DataGrid>
     </DockPanel>
    </TabItem>
    <!-- 기록 -->
    <TabItem Header="  변경 기록  ">
     <DockPanel>
      <Button x:Name="LogRefresh" DockPanel.Dock="Top" HorizontalAlignment="Left" Content="새로 고침" Margin="0,0,0,8"/>
      <DataGrid x:Name="LogGrid" AutoGenerateColumns="False" IsReadOnly="True" HeadersVisibility="Column" GridLinesVisibility="Horizontal">
       <DataGrid.Columns>
        <DataGridTextColumn Header="시각" Binding="{Binding At}" Width="150"/>
        <DataGridTextColumn Header="회원" Binding="{Binding Who}" Width="130"/>
        <DataGridTextColumn Header="내용" Binding="{Binding What}" Width="*"/>
       </DataGrid.Columns>
      </DataGrid>
     </DockPanel>
    </TabItem>
    <TabItem x:Name="MusicTab" Header="  배경음악  ">
     <DockPanel>
      <StackPanel DockPanel.Dock="Top" Orientation="Horizontal" Margin="0,0,0,10">
       <Button x:Name="MusicRefresh" Content="새로 고침"/>
       <TextBox x:Name="MusicTitle" Width="240" MaxLength="100" ToolTip="곡 제목 (비워 두면 파일 이름)"/>
       <Button x:Name="MusicUpload" Margin="8,0,0,0" Content="MP3 파일 올리기"/>
       <TextBlock x:Name="MusicNow" Margin="16,0,0,0" VerticalAlignment="Center" FontWeight="Bold" Foreground="#2F6B4F" Text="지금 나오는 곡: -"/>
      </StackPanel>
      <Grid>
       <Grid.ColumnDefinitions><ColumnDefinition/><ColumnDefinition Width="14"/><ColumnDefinition/></Grid.ColumnDefinitions>
       <DockPanel>
        <TextBlock DockPanel.Dock="Top" FontWeight="Bold" Margin="0,0,0,6" Text="노래 모음"/>
        <Button x:Name="MusicAdd" DockPanel.Dock="Bottom" Margin="0,10,0,0" Content="선택곡을 재생목록에 추가"/>
        <ListBox x:Name="MusicLibrary" DisplayMemberPath="title"/>
       </DockPanel>
       <DockPanel Grid.Column="2">
        <TextBlock DockPanel.Dock="Top" FontWeight="Bold" Margin="0,0,0,6" Text="광장 재생목록"/>
        <StackPanel DockPanel.Dock="Bottom" Orientation="Horizontal" Margin="0,10,0,0">
         <Button x:Name="MusicUp" Content="위로"/>
         <Button x:Name="MusicDown" Content="아래로"/>
         <Button x:Name="MusicRemove" Content="재생목록에서 빼기"/>
        </StackPanel>
        <ListBox x:Name="MusicPlaylist" DisplayMemberPath="title"/>
       </DockPanel>
      </Grid>
     </DockPanel>
    </TabItem>
    <!-- NPC 만들기·고치기·지우기 -->
    <TabItem x:Name="NpcTab" Header="  NPC  ">
     <Grid>
      <Grid.ColumnDefinitions><ColumnDefinition Width="215"/><ColumnDefinition Width="10"/><ColumnDefinition/></Grid.ColumnDefinitions>
      <DockPanel>
       <StackPanel DockPanel.Dock="Top" Orientation="Horizontal" Margin="0,0,0,8">
        <Button x:Name="NpcNew" Content="+ 새 NPC" Style="{StaticResource Main}"/>
        <Button x:Name="NpcRefresh" Content="새로 고침"/>
        <TextBlock x:Name="NpcCount" VerticalAlignment="Center" Foreground="#6B6458"/>
       </StackPanel>
       <TextBlock DockPanel.Dock="Bottom" TextWrapping="Wrap" Foreground="#6B6458" Margin="0,8,0,0"
                  Text="저장하면 광장에 바로 나타나고 바뀌어요. 좌표는 게임의 전체 지도(M)나 [위치 가져오기]로 알 수 있어요. '기본'은 게임에 원래 있는 NPC라 여기서 고칠 수 없어요."/>
       <DataGrid x:Name="NpcList" AutoGenerateColumns="False" IsReadOnly="True" HeadersVisibility="Column" GridLinesVisibility="Horizontal" SelectionMode="Single">
        <DataGrid.Columns>
         <DataGridTextColumn Header="#" Binding="{Binding Id}" Width="34"/>
         <DataGridTextColumn Header="이름" Binding="{Binding Name}" Width="*"/>
         <DataGridTextColumn Header="성향" Binding="{Binding Attitude}" Width="50"/>
         <DataGridTextColumn Header="상태" Binding="{Binding State}" Width="70"/>
        </DataGrid.Columns>
       </DataGrid>
      </DockPanel>
      <DockPanel Grid.Column="2">
       <StackPanel DockPanel.Dock="Bottom" Orientation="Horizontal" Margin="0,8,0,0">
        <Button x:Name="NpcSave" Content="저장 (광장에 바로 반영)" Style="{StaticResource Main}"/>
        <Button x:Name="NpcDelete" Content="이 NPC 지우기"/>
       </StackPanel>
       <ScrollViewer VerticalScrollBarVisibility="Auto">
        <StackPanel>
         <TextBlock x:Name="NpcTitle" FontSize="17" FontWeight="Bold" Text="새 NPC" Margin="0,0,0,10" TextWrapping="Wrap"/>
         <Button x:Name="NpcQuestManage" Content="퀘스트 관리" HorizontalAlignment="Left" Margin="0,0,0,10"/>
         <GroupBox Header="기본">
          <WrapPanel>
           <TextBlock Text="이름" VerticalAlignment="Center" Margin="0,0,6,0"/>
           <TextBox x:Name="NpcName" Width="140" MaxLength="12" Margin="0,0,14,0"/>
           <TextBlock Text="외모" VerticalAlignment="Center" Margin="0,0,6,0"/>
           <ComboBox x:Name="NpcLook" Width="230" Margin="0,0,14,0"/>
           <CheckBox x:Name="NpcEnabled" Content="광장에 내보내기" VerticalAlignment="Center" IsChecked="True"/>
           <TextBlock Text="크기" VerticalAlignment="Center" Margin="0,8,6,0"/>
           <TextBox x:Name="NpcSize" Width="50" Margin="0,8,14,0" ToolTip="0.5~1.5 (1 = 보통, 아이는 0.7 정도)"/>
           <TextBlock Text="자세" VerticalAlignment="Center" Margin="0,8,6,0"/>
           <ComboBox x:Name="NpcPose" Width="150" Margin="0,8,0,0"/>
          </WrapPanel>
         </GroupBox>
         <GroupBox Header="위치">
          <WrapPanel>
           <TextBlock Foreground="#6B6458" TextWrapping="Wrap" Margin="0,0,0,6" Width="2000" MaxWidth="560" HorizontalAlignment="Left" Text="X(동서)·Z(남북) 좌표. 방향은 도(0 = 남쪽 = 화면 아래). 지금 광장에 있는 사람이 서 있는 곳으로 정할 수도 있어요."/>
           <TextBlock Text="X" VerticalAlignment="Center" Margin="0,0,6,0"/>
           <TextBox x:Name="NpcX" Width="70" Margin="0,0,10,0"/>
           <TextBlock Text="Z" VerticalAlignment="Center" Margin="0,0,6,0"/>
           <TextBox x:Name="NpcZ" Width="70" Margin="0,0,10,0"/>
           <TextBlock Text="방향" VerticalAlignment="Center" Margin="0,0,6,0"/>
           <TextBox x:Name="NpcYaw" Width="55" Margin="0,0,18,0"/>
           <TextBlock Text="닉네임" VerticalAlignment="Center" Margin="0,0,6,0"/>
           <TextBox x:Name="NpcWho" Width="110" Margin="0,0,6,0" ToolTip="광장에 접속한 닉네임"/>
           <Button x:Name="NpcWhere" Content="위치 가져오기"/>
          </WrapPanel>
         </GroupBox>
         <GroupBox Header="전투">
          <StackPanel>
           <TextBlock Foreground="#6B6458" TextWrapping="Wrap" Margin="0,0,0,6" Text="온화: 맞아도 반격 안 함 · 중립: 때리면 쫓아와 공격 · 공격: 시야에 들어온 사람을 공격"/>
           <WrapPanel Margin="0,0,0,6">
            <TextBlock Text="성향" VerticalAlignment="Center" Margin="0,0,6,0"/>
            <ComboBox x:Name="NpcAttitude" Width="170" Margin="0,0,14,0"/>
            <CheckBox x:Name="NpcAttackable" Content="공격받을 수 있음 (끄면 무적)" VerticalAlignment="Center" IsChecked="True"/>
           </WrapPanel>
           <WrapPanel>
            <TextBlock Text="체력" VerticalAlignment="Center" Margin="0,0,6,0"/>
            <TextBox x:Name="NpcHp" Width="60" Margin="0,0,12,0" ToolTip="1~5000 (플레이어는 200)"/>
            <TextBlock Text="무기" VerticalAlignment="Center" Margin="0,0,6,0"/>
            <ComboBox x:Name="NpcWeapon" Width="190" Margin="0,0,12,0"/>
            <TextBlock Text="공격력" VerticalAlignment="Center" Margin="0,0,6,0"/>
            <TextBox x:Name="NpcDamage" Width="50" Margin="0,0,12,0" ToolTip="한 대에 0~200 (0이면 때리지 않아요)"/>
            <TextBlock Text="시야(m)" VerticalAlignment="Center" Margin="0,0,6,0"/>
            <TextBox x:Name="NpcSight" Width="45" Margin="0,0,12,0" ToolTip="2~40: 공격 NPC가 사람을 알아보는 거리, 쫓다가 포기하는 거리"/>
            <TextBlock Text="되살아남(초)" VerticalAlignment="Center" Margin="0,0,6,0"/>
            <TextBox x:Name="NpcRespawn" Width="45" ToolTip="1~600"/>
           </WrapPanel>
           <TextBlock Foreground="#6B6458" Margin="0,6,0,0" TextWrapping="Wrap" Text="고른 무기를 손에 들고 있어요 (주먹은 맨손). 피해·사거리는 고른 무기를 따라요."/>
          </StackPanel>
         </GroupBox>
         <GroupBox Header="움직임">
          <WrapPanel>
           <ComboBox x:Name="NpcMove" Width="120" Margin="0,0,14,0"/>
           <TextBlock Text="산책 반경(m)" VerticalAlignment="Center" Margin="0,0,6,0"/>
           <TextBox x:Name="NpcWander" Width="50" Margin="0,0,14,0" ToolTip="0~30"/>
           <TextBlock Text="걷는 빠르기" VerticalAlignment="Center" Margin="0,0,6,0"/>
           <TextBox x:Name="NpcPace" Width="50" ToolTip="0.2~1 (1 = 보통 걸음)"/>
          </WrapPanel>
         </GroupBox>
         <GroupBox Header="대사">
          <StackPanel>
           <TextBlock Foreground="#6B6458" TextWrapping="Wrap" Margin="0,0,0,6" Text="E를 누르면 한 줄씩 차례로 말해요 (한 줄에 하나, 20줄까지)."/>
           <TextBox x:Name="NpcLines" AcceptsReturn="True" Height="90" TextWrapping="Wrap" VerticalScrollBarVisibility="Auto"/>
          </StackPanel>
         </GroupBox>
         <GroupBox x:Name="NpcQuestForm" Header="퀘스트" Visibility="Collapsed">
          <StackPanel>
           <WrapPanel Margin="0,0,0,6">
            <TextBlock x:Name="NpcQuestCode" VerticalAlignment="Center"/>
           </WrapPanel>
           <CheckBox x:Name="NpcQuestOn" Content="퀘스트 주기" Margin="0,0,0,6"/>
           <StackPanel x:Name="NpcQuestPanel">
            <WrapPanel Margin="0,0,0,6">
             <TextBlock Text="제목" VerticalAlignment="Center" Margin="0,0,6,0"/>
             <TextBox x:Name="NpcQuestTitle" Width="200" MaxLength="24" Margin="0,0,14,0"/>
             <TextBlock Text="보상 골드" VerticalAlignment="Center" Margin="0,0,6,0"/>
             <TextBox x:Name="NpcQuestReward" Width="80" Margin="0,0,14,0" ToolTip="0~100000"/>
             <CheckBox x:Name="NpcQuestRepeat" Content="반복 퀘스트 (끝낼 때마다 다시 받고 보상도 매번)" VerticalAlignment="Center"/>
            </WrapPanel>
            <TextBlock Text="보상 장비" Margin="0,0,0,3"/>
            <ComboBox x:Name="NpcQuestGear" Margin="0,0,0,6"/>
            <TextBlock Text="선행 퀘스트 코드 (예: 12, 8:2 · 모두 완료하면 열려요)" Margin="0,0,0,3"/>
            <DockPanel Margin="0,0,0,6">
             <Button x:Name="NpcQuestPickRequires" DockPanel.Dock="Right" Content="목록에서 고르기" Margin="6,0,0,0"/>
             <TextBox x:Name="NpcQuestRequires" MaxLength="130"/>
            </DockPanel>
            <TextBlock Text="선행 퀘스트를 완료하지 않았을 때 대사 (선택)" Margin="0,0,0,3"/>
            <TextBox x:Name="NpcQuestLocked" MaxLength="120" Margin="0,0,0,6"/>
            <TextBlock Text="부탁하는 말 (퀘스트를 줄 때)" Margin="0,0,0,3"/>
            <TextBox x:Name="NpcQuestText" AcceptsReturn="False" Height="44" TextWrapping="Wrap" MaxLength="200" Margin="0,0,0,6"/>
            <TextBlock Text="진행 중 대사 (비우면 부탁하는 말을 다시 해요)" Margin="0,0,0,3"/>
            <TextBox x:Name="NpcQuestProgress" MaxLength="200" Margin="0,0,0,6"/>
            <WrapPanel Margin="0,0,0,6">
             <TextBlock Text="목표" VerticalAlignment="Center" Margin="0,0,6,0"/>
             <ComboBox x:Name="NpcQuestGoal" Width="150" Margin="0,0,14,0"/>
             <StackPanel x:Name="NpcVisitPanel" Orientation="Horizontal">
              <TextBlock Text="X" VerticalAlignment="Center" Margin="0,0,6,0"/>
              <TextBox x:Name="NpcQuestX" Width="65" Margin="0,0,8,0"/>
              <TextBlock Text="Z" VerticalAlignment="Center" Margin="0,0,6,0"/>
              <TextBox x:Name="NpcQuestZ" Width="65" Margin="0,0,8,0"/>
              <TextBlock Text="범위(m)" VerticalAlignment="Center" Margin="0,0,6,0"/>
              <TextBox x:Name="NpcQuestRadius" Width="45" Margin="0,0,8,0"/>
              <Button x:Name="NpcQuestWhere" Content="위 사람 위치로" ToolTip="위치 칸의 닉네임이 지금 서 있는 곳"/>
             </StackPanel>
             <StackPanel x:Name="NpcTalkPanel" Orientation="Horizontal">
              <TextBlock Text="말 걸 NPC" VerticalAlignment="Center" Margin="0,0,6,0"/>
              <ComboBox x:Name="NpcQuestNpc" Width="200"/>
             </StackPanel>
             <StackPanel x:Name="NpcBringPanel" Orientation="Horizontal">
              <TextBlock Text="가져올 물건" VerticalAlignment="Center" Margin="0,0,6,0"/>
              <ComboBox x:Name="NpcQuestItem" Width="200" ToolTip="그 물건을 든 채 이 NPC 옆에서 E를 누르면 건네고 끝나요"/>
             </StackPanel>
            </WrapPanel>
            <TextBlock Text="완료 대사 (끝냈을 때)" Margin="0,0,0,3"/>
            <TextBox x:Name="NpcQuestDone" MaxLength="120" Margin="0,0,0,6"/>
            <TextBlock Foreground="#6B6458" TextWrapping="Wrap" Margin="0,0,0,3" Text="마무리 대화 (선택, 8줄까지): 끝냈을 때 화면 아래 대화창이 떠서 [다음]을 누르며 한 줄씩 봐요 (그동안 캐릭터는 멈춰 있어요). '나:'로 시작하는 줄은 플레이어가 말해요. 쓰면 완료 대사 대신 나오고, 보상은 마지막 줄 뒤에 받아요."/>
            <TextBox x:Name="NpcQuestEnding" AcceptsReturn="True" Height="70" TextWrapping="Wrap" VerticalScrollBarVisibility="Auto"/>
           </StackPanel>
          </StackPanel>
         </GroupBox>
        </StackPanel>
       </ScrollViewer>
      </DockPanel>
     </Grid>
    </TabItem>
    <!-- 화이트리스트: 켜면 명단에 있는 회원과 관리자만 입장 -->
    <TabItem x:Name="WhiteTab" Header="  화이트리스트  ">
     <DockPanel>
      <StackPanel DockPanel.Dock="Top" Margin="0,0,0,8">
       <CheckBox x:Name="WhiteMode" Content="화이트리스트 모드 켜기" FontSize="15" FontWeight="Bold" Margin="0,0,0,6"/>
       <TextBlock Foreground="#6B6458" TextWrapping="Wrap" Margin="0,0,0,8"
                  Text="켜면 아래 명단에 있는 회원과 관리자만 광장에 들어올 수 있어요 (게스트는 못 들어와요). 켜는 순간 명단에 없는 사람은 광장에서 나가지고, '입장 잠김' 화면이 떠요. 서버를 다시 켜도 유지돼요."/>
       <WrapPanel>
        <Button x:Name="WhiteAdd" Content="← 왼쪽에서 고른 회원 추가" Style="{StaticResource Main}"/>
        <Button x:Name="WhiteRemove" Content="명단에서 고른 사람 빼기"/>
        <Button x:Name="WhiteRefresh" Content="새로 고침"/>
        <TextBlock x:Name="WhiteCount" VerticalAlignment="Center" Margin="8,0,0,0" Foreground="#6B6458"/>
       </WrapPanel>
      </StackPanel>
      <DataGrid x:Name="WhiteList" AutoGenerateColumns="False" IsReadOnly="True" HeadersVisibility="Column" GridLinesVisibility="Horizontal" SelectionMode="Extended">
       <DataGrid.Columns>
        <DataGridTextColumn Header="" Binding="{Binding Online}" Width="28"/>
        <DataGridTextColumn Header="닉네임" Binding="{Binding Nickname}" Width="120"/>
        <DataGridTextColumn Header="구글 이름" Binding="{Binding Name}" Width="110"/>
        <DataGridTextColumn Header="이메일" Binding="{Binding Email}" Width="*"/>
       </DataGrid.Columns>
      </DataGrid>
     </DockPanel>
    </TabItem>
    <!-- 게임 설정: 비서봇 고용비 같은 숫자 -->
    <TabItem x:Name="GachaTab" Header="  뽑기숍  ">
     <DockPanel Margin="4">
      <StackPanel DockPanel.Dock="Top" Margin="0,0,0,8">
       <WrapPanel Margin="0,0,0,6">
        <ComboBox x:Name="GachaMachine" Width="145" SelectedIndex="0">
         <ComboBoxItem Tag="left" Content="왼쪽 뽑기"/>
         <ComboBoxItem Tag="right" Content="오른쪽 뽑기"/>
        </ComboBox>
        <TextBlock Text="1회 가격" Margin="12,0,4,0" VerticalAlignment="Center"/>
        <TextBox x:Name="GachaPrice" Width="95"/>
        <TextBlock Text="G" Margin="5,0,10,0" VerticalAlignment="Center"/>
        <Button x:Name="GachaSave" Content="이 기계 저장" Style="{StaticResource Main}"/>
        <Button x:Name="GachaRefresh" Content="새로 고침"/>
       </WrapPanel>
       <TextBlock Text="경품을 추가한 뒤 수량과 비중을 표에서 수정하세요. 비중이 모두 같으면 같은 확률이에요. 경품이 비어 있으면 기계가 닫혀요." Foreground="#6B6458" TextWrapping="Wrap" Margin="0,0,0,7"/>
       <WrapPanel>
        <ComboBox x:Name="GachaPrize" Width="280" IsEditable="True" IsTextSearchEnabled="True" TextSearch.TextPath="Label" DisplayMemberPath="Label"/>
        <Button x:Name="GachaAdd" Content="경품 추가"/>
        <Button x:Name="GachaRemove" Content="선택 경품 빼기"/>
       </WrapPanel>
      </StackPanel>
      <DataGrid x:Name="GachaPrizes" AutoGenerateColumns="False" CanUserAddRows="False" CanUserDeleteRows="False" IsReadOnly="False" SelectionMode="Single">
       <DataGrid.Columns>
        <DataGridTextColumn Header="종류" Binding="{Binding Category}" Width="92" IsReadOnly="True"/>
        <DataGridTextColumn Header="경품" Binding="{Binding Name}" Width="*" IsReadOnly="True"/>
        <DataGridTextColumn Header="수량 / G" Binding="{Binding Amount, UpdateSourceTrigger=PropertyChanged}" Width="90"/>
        <DataGridTextColumn Header="추첨 비중" Binding="{Binding Weight, UpdateSourceTrigger=PropertyChanged}" Width="90"/>
       </DataGrid.Columns>
      </DataGrid>
     </DockPanel>
    </TabItem>
    <TabItem x:Name="SettingsTab" Header="  게임 설정  ">
     <StackPanel Margin="4">
      <GroupBox Header="비서봇 고용비" Padding="10">
       <StackPanel>
        <TextBlock Foreground="#6B6458" TextWrapping="Wrap" Margin="0,0,0,8"
                   Text="주인이 없는 비서봇에게 E를 눌러 고용할 때 내는 골드예요. 저장하면 광장에 바로 적용돼요 (이미 고용한 사람은 그대로)."/>
        <WrapPanel>
         <TextBox x:Name="AssistantPrice" Width="140" FontSize="15" VerticalContentAlignment="Center"/>
         <TextBlock Text=" G" VerticalAlignment="Center" FontSize="15" Margin="0,0,10,0"/>
         <Button x:Name="SettingsSave" Content="저장" Style="{StaticResource Main}"/>
         <Button x:Name="SettingsRefresh" Content="새로 고침"/>
        </WrapPanel>
       </StackPanel>
      </GroupBox>
      <GroupBox Header="촌장봇 첫 대화 선물" Padding="10" Margin="0,10,0,0">
       <StackPanel>
        <CheckBox x:Name="ChiefGiftEnabled" Content="첫 대화 선물 지급" Margin="0,0,0,8"/>
        <TextBlock Text="첫 대사"/>
        <TextBox x:Name="ChiefGiftLine" MaxLength="200" AcceptsReturn="True" TextWrapping="Wrap" MinHeight="60" Margin="0,4,0,8"/>
        <WrapPanel Margin="0,0,0,6">
         <TextBlock Text="보상 장비" VerticalAlignment="Center" Margin="0,0,8,0"/>
         <ComboBox x:Name="ChiefGiftItem" Width="220" DisplayMemberPath="Label" SelectedValuePath="Id" IsTextSearchEnabled="True"/>
        </WrapPanel>
        <CheckBox x:Name="ChiefGiftNewCampaign" Content="새 행사로 시작 · 받은 계정도 한 번 더 받을 수 있어요" Margin="0,0,0,6"/>
        <TextBlock x:Name="ChiefGiftCampaign" Foreground="#6B6458" TextWrapping="Wrap" Margin="0,0,0,3"/>
        <WrapPanel>
         <Button x:Name="ChiefGiftSave" Content="선물 설정 저장" Style="{StaticResource Main}"/>
         <Button x:Name="ChiefGiftReload" Content="새로 고침"/>
        </WrapPanel>
       </StackPanel>
      </GroupBox>
      <GroupBox Header="자동차 가게 (딜러봇)" Padding="10" Margin="0,10,0,0">
       <StackPanel>
        <TextBlock Foreground="#6B6458" TextWrapping="Wrap" Margin="0,0,0,8"
                   Text="광장의 자동차 가게에서 딜러봇이 파는 차와 가격이에요. '판매'를 체크한 차만 팔아요. 산 차는 그 계정의 '내 차'가 되고, 이미 가진 차는 다시 살 수 없어요. 저장하면 광장에 바로 적용돼요."/>
        <DataGrid x:Name="DealerGoods" AutoGenerateColumns="False" CanUserAddRows="False" CanUserDeleteRows="False" IsReadOnly="False" SelectionMode="Single" Height="190">
         <DataGrid.Columns>
          <DataGridCheckBoxColumn Header="판매" Binding="{Binding Sell, UpdateSourceTrigger=PropertyChanged}" Width="60"/>
          <DataGridTextColumn Header="차" Binding="{Binding Name}" Width="*" IsReadOnly="True"/>
          <DataGridTextColumn Header="가격 (G)" Binding="{Binding Price, UpdateSourceTrigger=PropertyChanged}" Width="120"/>
         </DataGrid.Columns>
        </DataGrid>
        <WrapPanel Margin="0,8,0,0">
         <Button x:Name="DealerSave" Content="자동차 가게 저장" Style="{StaticResource Main}"/>
         <Button x:Name="DealerReload" Content="새로 고침"/>
        </WrapPanel>
       </StackPanel>
      </GroupBox>
      <GroupBox Header="상점 판매 목록 (오리 상점 · 옷가게 · 스킬 가게)" Padding="10" Margin="0,10,0,0">
       <StackPanel>
        <TextBlock Foreground="#6B6458" TextWrapping="Wrap" Margin="0,0,0,8"
                   Text="가게를 고르면 그 가게에서 팔 수 있는 물건이 모두 나와요. '판매'를 체크하고 가격을 넣은 물건만 팔아요(체크한 순서가 아니라 목록 순서로 진열). 오리 상점은 무기·도구, 옷가게는 모자·상의·얼굴·목 장비, 스킬 가게는 스킬을 팔아요. 이미 가진 장비·스킬은 다시 살 수 없어요. 저장하면 광장에 바로 적용돼요."/>
        <WrapPanel Margin="0,0,0,6">
         <TextBlock Text="가게" VerticalAlignment="Center" Margin="0,0,8,0"/>
         <ComboBox x:Name="ShopPick" Width="200" DisplayMemberPath="Name" SelectedValuePath="Id"/>
        </WrapPanel>
        <DataGrid x:Name="ShopGoods" AutoGenerateColumns="False" CanUserAddRows="False" CanUserDeleteRows="False" IsReadOnly="False" SelectionMode="Single" Height="240">
         <DataGrid.Columns>
          <DataGridCheckBoxColumn Header="판매" Binding="{Binding Sell, UpdateSourceTrigger=PropertyChanged}" Width="60"/>
          <DataGridTextColumn Header="종류" Binding="{Binding Category}" Width="80" IsReadOnly="True"/>
          <DataGridTextColumn Header="물건" Binding="{Binding Name}" Width="*" IsReadOnly="True"/>
          <DataGridTextColumn Header="가격 (G)" Binding="{Binding Price, UpdateSourceTrigger=PropertyChanged}" Width="120"/>
         </DataGrid.Columns>
        </DataGrid>
        <WrapPanel Margin="0,8,0,0">
         <Button x:Name="ShopSave" Content="이 가게 저장" Style="{StaticResource Main}"/>
         <Button x:Name="ShopReload" Content="새로 고침"/>
        </WrapPanel>
       </StackPanel>
      </GroupBox>
      <GroupBox Header="부동산 (노을 마을 1~10번지 · 대저택)" Padding="10" Margin="0,10,0,0">
       <StackPanel>
        <TextBlock Foreground="#6B6458" TextWrapping="Wrap" Margin="0,0,0,8"
                   Text="집마다 가격과 판매 여부를 정해요. 노을 마을 집은 바로 옆 주차칸 1칸과 함께 팔려요. 한 계정은 집 한 채만 가질 수 있고, 주인이 있는 집은 주인과 '내 집' 앱에서 허락한 사람만 들어가요. '주인 해제'는 그 집을 다시 매물로 돌려요(골드는 돌려주지 않아요)."/>
        <DataGrid x:Name="HomeGrid" AutoGenerateColumns="False" CanUserAddRows="False" CanUserDeleteRows="False" IsReadOnly="False" SelectionMode="Single" Height="240">
         <DataGrid.Columns>
          <DataGridTextColumn Header="집" Binding="{Binding Label}" Width="*" IsReadOnly="True"/>
          <DataGridCheckBoxColumn Header="판매" Binding="{Binding Sell, UpdateSourceTrigger=PropertyChanged}" Width="60"/>
          <DataGridTextColumn Header="가격 (G)" Binding="{Binding Price, UpdateSourceTrigger=PropertyChanged}" Width="110"/>
          <DataGridTextColumn Header="주인" Binding="{Binding Owner}" Width="130" IsReadOnly="True"/>
          <DataGridTextColumn Header="허락" Binding="{Binding Guests}" Width="60" IsReadOnly="True"/>
         </DataGrid.Columns>
        </DataGrid>
        <WrapPanel Margin="0,8,0,0">
         <Button x:Name="HomeSave" Content="고른 집 저장" Style="{StaticResource Main}"/>
         <Button x:Name="HomeRelease" Content="고른 집 주인 해제"/>
         <Button x:Name="HomeReload" Content="새로 고침"/>
        </WrapPanel>
       </StackPanel>
      </GroupBox>
     </StackPanel>
    </TabItem>
    <TabItem x:Name="ActivityTab" Header="  골드·사망 기록  ">
     <DockPanel>
      <StackPanel DockPanel.Dock="Top" Orientation="Horizontal" Margin="0,0,0,8">
       <ComboBox x:Name="ActivityKind" Width="100" SelectedIndex="0">
        <ComboBoxItem Content="전체"/><ComboBoxItem Content="골드"/><ComboBoxItem Content="사망"/>
       </ComboBox>
       <TextBlock Text="닉네임 / 계정 ID" VerticalAlignment="Center" Margin="10,0,6,0"/>
       <TextBox x:Name="ActivitySearch" Width="220" MaxLength="80"/>
       <Button x:Name="ActivityReload" Content="조회" Margin="6,0"/>
       <Button x:Name="ActivityMore" Content="이전 200건" IsEnabled="False"/>
      </StackPanel>
      <TextBlock DockPanel.Dock="Bottom" Text="잠수 보상은 한국 날짜별 합계이며, 시각과 잔액은 마지막 지급 기준입니다." Margin="0,6,0,0"/>
      <DataGrid x:Name="ActivityGrid" AutoGenerateColumns="False" IsReadOnly="True" HeadersVisibility="Column">
       <DataGrid.Columns>
        <DataGridTextColumn Header="시각" Binding="{Binding At}" Width="145"/>
        <DataGridTextColumn Header="구분" Binding="{Binding Kind}" Width="58"/>
        <DataGridTextColumn Header="대상" Binding="{Binding Who}" Width="115"/>
        <DataGridTextColumn Header="처치자" Binding="{Binding Killer}" Width="110"/>
        <DataGridTextColumn Header="사유" Binding="{Binding Why}" Width="170"/>
        <DataGridTextColumn Header="변동 G" Binding="{Binding Delta}" Width="92"/>
        <DataGridTextColumn Header="잔액 G" Binding="{Binding Balance}" Width="95"/>
        <DataGridTextColumn Header="대상 ID" Binding="{Binding Uid}" Width="260"/>
        <DataGridTextColumn Header="처치자 ID" Binding="{Binding OtherId}" Width="260"/>
       </DataGrid.Columns>
      </DataGrid>
     </DockPanel>
    </TabItem>
   </TabControl>
  </Grid>
 </DockPanel>
</Window>
'@
$Window = [Windows.Markup.XamlReader]::Load((New-Object Xml.XmlNodeReader $Xaml))
$ui = @{}
foreach ($name in 'Target','ConnectButton','RefreshButton','Status','SearchButton','SearchBox','SelectedInfo','Members','Tabs','MemberTitle','MemberEmail','MemberInfo','EmailCopy','MemberDelete','NickBox','NickSave','GoldNow','GoldBox',
 'GoldSet','GoldAdd','GoldTake','Weapons','WeaponSave','WeaponRemove','WeaponReset','WeaponAdd','Skills','SkillsEmpty','SkillsAdd','SkillsRemove','GearTool','GearToolEmpty','GearToolAdd','GearToolRemove','GearHat','GearHatEmpty','GearHatAdd','GearHatRemove','GearTop','GearTopEmpty','GearTopAdd','GearTopRemove','GearCar','GearCarEmpty','GearCarAdd','GearCarRemove','LockBox','GiveCount','GiveButton','GiveInfo',
 'CatalogGrid','ActivityTab','ActivityKind','ActivitySearch','ActivityReload','ActivityMore','ActivityGrid','LogRefresh','LogGrid','MusicTab','MusicRefresh','MusicTitle','MusicUpload','MusicAdd','MusicLibrary','MusicUp','MusicDown','MusicRemove','MusicPlaylist','MusicNow',
 'NpcTab','NpcNew','NpcRefresh','NpcCount','NpcList','NpcSave','NpcDelete','NpcTitle','NpcName','NpcLook','NpcEnabled','NpcX','NpcZ','NpcYaw','NpcWho','NpcWhere',
 'NpcAttitude','NpcAttackable','NpcHp','NpcWeapon','NpcDamage','NpcSight','NpcRespawn','NpcMove','NpcWander','NpcPace','NpcLines','NpcQuestOn','NpcQuestPanel',
 'NpcQuestForm','NpcQuestManage','NpcQuestCode','NpcQuestGear','NpcQuestRequires','NpcQuestPickRequires','NpcQuestLocked','NpcQuestProgress',
'NpcQuestTitle','NpcQuestReward','NpcQuestText','NpcQuestGoal','NpcVisitPanel','NpcQuestX','NpcQuestZ','NpcQuestRadius','NpcQuestWhere','NpcTalkPanel','NpcQuestNpc','NpcQuestDone','NpcSize','NpcPose','NpcBringPanel','NpcQuestItem','NpcQuestEnding','NpcQuestRepeat','WhiteTab','WhiteMode','WhiteAdd','WhiteRemove','WhiteRefresh','WhiteCount','WhiteList','SettingsTab','AssistantPrice','SettingsSave','SettingsRefresh','GachaTab','GachaMachine','GachaPrice','GachaSave','GachaRefresh','GachaPrize','GachaAdd','GachaRemove','GachaPrizes',
'ChiefGiftEnabled','ChiefGiftLine','ChiefGiftItem','ChiefGiftNewCampaign','ChiefGiftCampaign','ChiefGiftSave','ChiefGiftReload','DealerGoods','DealerSave','DealerReload','ShopPick','ShopGoods','ShopSave','ShopReload','HomeGrid','HomeSave','HomeRelease','HomeReload') { $ui[$name] = $Window.FindName($name) }
if ($CheckUi) { 'UI OK'; return }
$ui.Target.SelectedIndex = $(if ($Local) { 1 } else { 0 })

# ---------- 동작 ----------
function Show-Status([string]$text) {
 $ui.Status.Text = $text
 $Window.Dispatcher.Invoke([Action] {}, [Windows.Threading.DispatcherPriority]::Background)
}
function Show-Error([string]$text) {
 [void][Windows.MessageBox]::Show($Window, $text, '관리자', 'OK', 'Warning')
}
# 실패해도 프로그램이 꺼지지 않게: 모든 버튼 동작을 이것으로 감쌉니다.
function Invoke-Safe([scriptblock]$work) {
 try { & $work } catch { Show-Status ''; Show-Error ($_.Exception.Message) }
}
function Format-Gold($value) { return ('{0:N0} G' -f [decimal]$value) }
function Get-Amount {
 $text = ($ui.GoldBox.Text -replace '[,\s]', '')
 if ($text -notmatch '^\d{1,13}$') { throw '골드 칸에 숫자만 넣어 주세요.' }
 return $text
}

$kindNames = @{ weapon = '무기'; skill = '스킬'; gear = '장비'; gold = '골드' }
function Load-Catalog {
 $script:Catalog = Invoke-Admin GET '/catalog'
 $rows = New-Object Collections.ObjectModel.ObservableCollection[object]
 foreach ($w in $script:Catalog.weapons) { $rows.Add([pscustomobject]@{ Kind = '무기'; Type = 'weapon'; Id = $w.id; Name = $w.name; Detail = "최대 별 $($w.maxStars)" }) }
 foreach ($s in $script:Catalog.skills) { $rows.Add([pscustomobject]@{ Kind = '스킬'; Type = 'skill'; Id = $s.id; Name = $s.name; Detail = $s.detail }) }
 foreach ($g in $script:Catalog.gear) { $rows.Add([pscustomobject]@{ Kind = '장비'; Type = 'gear'; Id = $g.id; Name = $g.name; Detail = $g.kind }) }
 $rows.Add([pscustomobject]@{ Kind = '골드'; Type = 'gold'; Id = 'gold'; Name = '골드'; Detail = '개수 칸의 금액만큼 더해 줘요' })
 $ui.CatalogGrid.ItemsSource = $rows
}
function Load-Members {
 Load-Catalog   # 검색할 때마다 목록도 새로: 배포된 새 아이템이 바로 보여요.
 $selected = @($ui.Members.SelectedItems | ForEach-Object { $_.Id })
 $q = [Uri]::EscapeDataString($ui.SearchBox.Text.Trim())
 $list = (Invoke-Admin GET "/members?q=$q").members
 $rows = New-Object Collections.ObjectModel.ObservableCollection[object]
 foreach ($m in $list) {
  $rows.Add([pscustomobject]@{ Id = $m.id; Nickname = $(if ($m.nickname) { $m.nickname } else { '(닉네임 없음)' }); Name = $m.name; Email = $m.email
   Gold = $m.gold; GoldText = ('{0:N0}' -f [decimal]$m.gold); Online = $(if ($m.online) { '🟢' } else { '' })
   Listed = $(if ($script:WhiteIds -contains $m.id) { '✔' } else { '' }) })
 }
 $ui.Members.ItemsSource = $rows
 foreach ($row in $rows) { if ($selected -contains $row.Id) { [void]$ui.Members.SelectedItems.Add($row) } }
 Show-Status "회원 $($rows.Count)명"
}
function Update-Selection {
 $n = $ui.Members.SelectedItems.Count
 $ui.SelectedInfo.Text = $(if ($n) { "${n}명 선택됨" } else { '선택된 회원 없음' })
 $ui.GiveInfo.Text = "→ 선택한 회원 ${n}명"
}
function Show-Account($account) {
 $script:Current = $account
 $m = $account.member
 $nick = $(if ($m.nickname) { $m.nickname } else { '(닉네임 없음)' })
 $ui.MemberTitle.Text = "$nick  ·  $($m.name)  $(if ($m.online) { '🟢 접속 중' } else { '' })"
 $ui.MemberEmail.Text = $(if ($m.email) { $m.email } else { '(이메일 없음)' })
 $when = { param($t) if (-not $t) { return '-' } try { ([datetime]$t).ToLocalTime().ToString('yyyy-MM-dd HH:mm') } catch { "$t" } }
 $admin = ($m.role -and $m.role -ne 'USER') -or $m.owner
 $ui.MemberInfo.Text = "가입 $(& $when $m.createdAt)  ·  마지막 로그인 $(& $when $m.lastLogin)$(if ($admin) { '  ·  관리자 계정 (지울 수 없음)' })  ·  계정 번호 $($m.id)"
 $ui.EmailCopy.IsEnabled = [bool]$m.email
 $ui.MemberDelete.IsEnabled = -not $admin
 $ui.NickBox.Text = $(if ($m.nickname) { $m.nickname } else { '' })
 $ui.GoldNow.Text = Format-Gold $m.gold
 # 무기: 가진 무기만. (DataTable이라 표에서 별·개수를 바로 고칠 수 있어요)
 $script:Original = @{}
 $table = New-Object Data.DataTable
 foreach ($c in @(@('Id', [string]), @('Name', [string]), @('Stars', [int]), @('Max', [int]), @('Copies', [int]), @('State', [string]))) { [void]$table.Columns.Add($c[0], $c[1]) }
 foreach ($w in $script:Catalog.weapons) {
  $own = $account.weapons | Where-Object { $_.id -eq $w.id } | Select-Object -First 1
  if (-not $own) { continue }
  $stars = [int]$own.stars; $copies = [int]$own.copies; $state = $(if ($own.equipped) { '들고 있음' } else { '' })
  $script:Original[$w.id] = "$stars/$copies"
  [void]$table.Rows.Add($w.id, $w.name, $stars, [int]$w.maxStars, $copies, $state)
 }
 $ui.Weapons.ItemsSource = $table.DefaultView
 Fill-Owned $account
}
# 스킬과 장비: 가진 것만 각자 표에. 새로 줄 것은 [+ 추가] 창에서 골라요 (종류가 많아져도 표가 한 줄씩 늘 뿐).
function Fill-Owned($account) {
 $script:Missing = @{}
 $owned = @{}
 foreach ($k in 'skill','Tool','Hat','Top','Car') { $script:Missing[$k] = New-Object Collections.ObjectModel.ObservableCollection[object]; $owned[$k] = New-Object Collections.ObjectModel.ObservableCollection[object] }
 $skills = $owned.skill
 foreach ($s in $script:Catalog.skills) {
  $row = [pscustomobject]@{ Type = 'skill'; Id = $s.id; Kind = '스킬'; Name = $s.name; Detail = $s.detail }
  if (@($account.skills) -contains $s.id) { $skills.Add($row) } else { $script:Missing.skill.Add($row) }
 }
 foreach ($g in $script:Catalog.gear) {
  $row = [pscustomobject]@{ Type = 'gear'; Id = $g.id; Kind = $g.kind; Name = $g.name; Detail = $g.kind }
  # 서버가 알려 주는 종류(도구·모자·상의·차)대로 각자의 표에.
  $k = $(switch ($g.kind) { '모자' { 'Hat' } '상의' { 'Top' } '차' { 'Car' } default { 'Tool' } })
  if (@($account.gear) -contains $g.id) { $owned[$k].Add($row) } else { $script:Missing[$k].Add($row) }
 }
 $ui.Skills.ItemsSource = $skills
 $ui.SkillsEmpty.Visibility = $(if ($skills.Count) { 'Collapsed' } else { 'Visible' })
 foreach ($k in 'Tool','Hat','Top','Car') {
  $ui["Gear$k"].ItemsSource = $owned[$k]
  $ui["Gear${k}Empty"].Visibility = $(if ($owned[$k].Count) { 'Collapsed' } else { 'Visible' })
 }
}
# [+ 추가]: 전체 목록 창을 띄워 고른 것(여러 개 가능)을 지금 회원에게 줍니다.
function Show-Picker([string]$title, $rows, [bool]$withCount) {
 [xml]$x = @"
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Title="$title" Width="620" Height="520" WindowStartupLocation="CenterOwner" FontFamily="Malgun Gothic" FontSize="13" Background="#F4F1EA">
 <DockPanel Margin="12">
  <DockPanel DockPanel.Dock="Top" Margin="0,0,0,8">
   <TextBlock Text="찾기" VerticalAlignment="Center" Margin="0,0,8,0"/>
   <TextBox x:Name="Find" Padding="4,3"/>
  </DockPanel>
  <StackPanel DockPanel.Dock="Bottom" Orientation="Horizontal" HorizontalAlignment="Right" Margin="0,10,0,0">
   <TextBlock x:Name="CountLabel" Text="개수" VerticalAlignment="Center" Margin="0,0,6,0"/>
   <TextBox x:Name="Count" Width="70" Text="1" Padding="4,3" Margin="0,0,12,0"/>
   <Button x:Name="Ok" Content="추가" Padding="16,5" Margin="0,0,6,0" Background="#2F9C95" Foreground="White" FontWeight="SemiBold" IsDefault="True"/>
   <Button x:Name="Cancel" Content="닫기" Padding="12,5" IsCancel="True"/>
  </StackPanel>
  <TextBlock DockPanel.Dock="Bottom" Text="Ctrl/Shift로 여러 개 고를 수 있어요 · 두 번 누르면 바로 추가" Foreground="#6B6458" Margin="0,6,0,0"/>
  <DataGrid x:Name="List" AutoGenerateColumns="False" IsReadOnly="True" HeadersVisibility="Column" GridLinesVisibility="Horizontal" SelectionMode="Extended">
   <DataGrid.Columns>
    <DataGridTextColumn Header="종류" Binding="{Binding Kind}" Width="70"/>
    <DataGridTextColumn Header="이름" Binding="{Binding Name}" Width="150"/>
    <DataGridTextColumn Header="설명" Binding="{Binding Detail}" Width="*"/>
   </DataGrid.Columns>
  </DataGrid>
 </DockPanel>
</Window>
"@
 $dialog = [Windows.Markup.XamlReader]::Load((New-Object Xml.XmlNodeReader $x))
 $dialog.Owner = $Window
 $list = $dialog.FindName('List'); $find = $dialog.FindName('Find'); $count = $dialog.FindName('Count')
 if (-not $withCount) { $count.Visibility = 'Collapsed'; $dialog.FindName('CountLabel').Visibility = 'Collapsed' }
 $list.ItemsSource = $rows
 $view = [Windows.Data.CollectionViewSource]::GetDefaultView($rows)
 $find.Add_TextChanged({
  $q = $find.Text.Trim()
  $view.Filter = $(if ($q) { [Predicate[object]] { param($r) "$($r.Name) $($r.Kind) $($r.Id)" -like "*$q*" }.GetNewClosure() } else { $null })
 }.GetNewClosure())
 $result = @{ items = @(); count = 1 }
 $accept = {
  $n = 1
  if ($withCount -and -not [int]::TryParse($count.Text.Trim(), [ref]$n) -or $n -lt 1 -or $n -gt 20) {
   [void][Windows.MessageBox]::Show($dialog, '개수는 1~20 사이 숫자로 넣어 주세요.', '추가', 'OK', 'Warning'); return
  }
  if (-not $list.SelectedItems.Count) { [void][Windows.MessageBox]::Show($dialog, '목록에서 하나 이상 고르세요.', '추가', 'OK', 'Warning'); return }
  $result.items = @($list.SelectedItems); $result.count = $n
  $dialog.DialogResult = $true
 }.GetNewClosure()
 $dialog.FindName('Ok').Add_Click($accept)
 $list.Add_MouseDoubleClick($accept)
 $dialog.Add_ContentRendered({ $find.Focus() }.GetNewClosure())
 if ($dialog.ShowDialog()) { return $result }
 return $null
}
function Add-ToMember($picked) {
 if (-not $picked) { return }
 $uid = $script:Current.member.id
 $failed = @()
 foreach ($item in $picked.items) {
  $r = (Invoke-Admin POST '/give' @{ members = @($uid); kind = $item.Type; id = $item.Id; count = $picked.count }).results[0]
  if (-not $r.ok) { $failed += "$($item.Name): $(Get-ErrorText $r.error 409)" }
 }
 Open-Member $uid
 $names = ($picked.items | ForEach-Object { $_.Name }) -join ', '
 if ($failed.Count) { Show-Error ("못 준 것이 있어요:`n" + ($failed -join "`n")) }
 Show-Status "추가함: $names"
}
function Open-Member([string]$uid) { Show-Account (Invoke-Admin GET "/members/$uid") }
function Refresh-MemberRow {
 if (-not $script:Current) { return }
 foreach ($row in $ui.Members.ItemsSource) {
  if ($row.Id -eq $script:Current.member.id) {
   $row.Gold = $script:Current.member.gold; $row.GoldText = ('{0:N0}' -f [decimal]$row.Gold)
   if ($script:Current.member.nickname) { $row.Nickname = $script:Current.member.nickname }
  }
 }
 $ui.Members.Items.Refresh()
}
function Set-Nickname {
 if (-not $script:Current) { throw '회원을 먼저 고르세요.' }
 $nick = $ui.NickBox.Text.Trim()
 if ($nick -notmatch '^[가-힣A-Za-z0-9_]{2,12}$') { throw $Errors['Invalid nickname'] }
 Show-Account (Invoke-Admin POST "/members/$($script:Current.member.id)/nickname" @{ nickname = $nick })
 Refresh-MemberRow
 Show-Status "닉네임: $nick"
}
function Set-Gold([string]$mode, [string]$amount) {
 if (-not $script:Current) { throw '회원을 먼저 고르세요.' }
 Show-Account (Invoke-Admin POST "/members/$($script:Current.member.id)/gold" @{ mode = $mode; amount = $amount })
 Refresh-MemberRow
 Show-Status "골드: $(Format-Gold $script:Current.member.gold)"
}
# 지금 나오는 곡: the server's shared radio clock (everyone hears the same song at the same spot).
$script:MusicNow = $null
function Format-Time([double]$s) { $t = [int][Math]::Floor([Math]::Max(0, $s)); '{0}:{1:00}' -f [int][Math]::Floor($t / 60), ($t % 60) }
function Show-NowPlaying {
 $now = $script:MusicNow
 if (-not $now) { $ui.MusicNow.Text = '지금 나오는 곡: 없음 (재생목록이 비어 있어요)'; return }
 $at = [double]$now.offset + ((Get-Date) - $now.received).TotalSeconds
 $ui.MusicNow.Text = "지금 나오는 곡: $($now.title)  ($(Format-Time $at) / $(Format-Time ([double]$now.seconds)))"
}
function Show-Music($data, [string]$selected = '') {
 $script:MusicNow = $(if ($data.now) { [pscustomobject]@{ title = $data.now.title; offset = [double]$data.now.offset; seconds = [double]$data.now.seconds; received = Get-Date } } else { $null })
 Show-NowPlaying
 $ui.MusicLibrary.ItemsSource = @($data.library | Where-Object { $_ })
 $ui.MusicPlaylist.ItemsSource = @($data.playlist | Where-Object { $_ })
 if ($selected) {
  $ui.MusicPlaylist.SelectedItem = $ui.MusicPlaylist.ItemsSource | Where-Object { $_.id -eq $selected } | Select-Object -First 1
 }
}
function Load-Music {
 if (-not $script:Base) { throw '먼저 서버에 연결해 주세요.' }
 Show-Music (Invoke-Admin GET '/music')
}
function Edit-Music([string]$action, $track, [int]$direction = 0) {
 if (-not $track) { throw '먼저 곡을 골라 주세요.' }
 if (-not $script:Base) { throw '먼저 서버에 연결해 주세요.' }
 Show-Music (Invoke-Admin POST '/music' @{ action = $action; id = $track.id; direction = $direction }) $track.id
 Show-Status '광장 재생목록을 저장했어요.'
}
function Load-Log {
 # 코드 대신 이름으로 보여 줘요 (katana → 카타나).
 $names = @{}
 foreach ($list in @($script:Catalog.weapons, $script:Catalog.skills, $script:Catalog.gear)) { foreach ($i in $list) { $names[$i.id] = $i.name } }
 $nameOf = { param($id) if ($id -and $names.ContainsKey($id)) { $names[$id] } else { $id } }
 $rows = New-Object Collections.ObjectModel.ObservableCollection[object]
 foreach ($entry in (Invoke-Admin GET '/log').log) {
  $who = $(if ($entry.action -eq 'member-delete') { $(if ($entry.detail.nickname) { $entry.detail.nickname } else { $entry.detail.name }) } elseif ($entry.nickname) { $entry.nickname } elseif ($entry.name) { $entry.name } elseif ($entry.action -in 'lock','whitelist','whitelist-add','whitelist-remove','music-playlist','music-upload','npc-add','npc-edit','npc-remove','chief-gift') { '(광장)' } else { '(지운 회원)' })
  $d = $entry.detail
  $what = switch ($entry.action) {
   'give' { $(if ($d.kind -eq 'gold') { "주기: 골드 +$($d.count)" } elseif ($d.kind -eq 'weapon') { "주기: 무기 $(& $nameOf $d.id) × $($d.count)" } else { "주기: $($kindNames[$d.kind]) $(& $nameOf $d.id)" }) }
   'nickname' { "닉네임 $(if ($d.from) { $d.from } else { '(없음)' }) → $($d.to)" }
   'gold' { "골드 $(if ($d.mode -eq 'set') { '정하기' } else { '더하기' }) $($d.amount) → $($d.gold)" }
   'weapon' { "무기 $(& $nameOf $d.weapon): 별 $($d.stars), 개수 $($d.copies)" }
   'weapon-remove' { "무기 $(& $nameOf $d.weapon) 빼앗기" }
   'lock' { $(if ($d.locked) { '광장 입장 잠금' } else { '광장 입장 잠금 풀기' }) }
   'music-upload' { "배경음악 올리기 · $($d.title)" }
   'music-playlist' { "재생목록 $(@{add='추가';remove='빼기';move='순서 바꾸기'}[$d.action]) · $($d.title)" }
   'chief-gift' { "촌장봇 첫 선물 · 행사 $($d.campaign) · $(if ($d.enabled) { '지급 켜짐' } else { '지급 꺼짐' })" }
   'remove' { "$($kindNames[$d.kind]) $(& $nameOf $d.id) 빼앗기" }
   'npc-add' { "NPC 만들기 #$($d.id) $($d.name)" }
   'npc-edit' { "NPC 고치기 #$($d.id) $($d.name)" }
   'npc-remove' { "NPC 지우기 #$($d.id)" }
   'member-delete' { "계정 삭제 · $($d.name) · $($d.email) · $($d.gold)G$(if ($d.online) { ' (접속 중이라 내보냄)' })" }
   'whitelist' { "화이트리스트 $(if ($d.enabled) { '켜기' } else { '끄기' })$(if ($d.out) { " (내보낸 사람 $($d.out)명)" })" }
   'whitelist-add' { "화이트리스트에 $($d.count)명 추가" }
   'whitelist-remove' { "화이트리스트에서 $($d.count)명 빼기$(if ($d.out) { " (내보낸 사람 $($d.out)명)" })" }
   default { "$($entry.action) $(ConvertTo-Json $d -Compress)" }
  }
  $at = $entry.at
  try { $at = ([datetime]$entry.at).ToLocalTime().ToString('yyyy-MM-dd HH:mm:ss') } catch {}
  $rows.Add([pscustomobject]@{ At = $at; Who = $who; What = $what })
 }
 $ui.LogGrid.ItemsSource = $rows
}

$ui.ConnectButton.Add_Click({
 Invoke-Safe {
  $production = $ui.Target.SelectedIndex -eq 0
  Show-Status $(if ($production) { '운영 서버에 SSH 터널을 여는 중…' } else { '시험 서버에 연결하는 중…' })
  Connect-Server $production
  $script:GachaSide = $null
  $script:GachaDrafts = @{}
  $ui.GachaPrizes.ItemsSource = $null
  $ui.GachaPrice.Clear()
  if ($ui.Tabs.SelectedItem -eq $ui.GachaTab) { Load-Gacha }
  $script:ChiefGiftRevision = $null
  if ($ui.Tabs.SelectedItem -eq $ui.SettingsTab) { Load-Settings }
  Load-Catalog
  Show-Lock ((Invoke-Admin GET '/lock').locked)
  $ui.LockBox.IsEnabled = $true
  $ui.RefreshButton.IsEnabled = $true
  try { Show-Whitelist (Invoke-Admin GET '/whitelist') } catch {}
  Load-Members
  Load-Log
  $Window.Title = "Crazy Plaza 관리자 — $(if ($production) { '운영 서버' } else { '이 PC 시험 서버' })"
 }
})
# 새로고침: 연결은 그대로 두고 서버에서 전부 다시 받아요 (게임 안에서 바뀐 골드·아이템까지).
function Refresh-All {
 if (-not $script:Base) { return }
 Show-Status '새로 불러오는 중…'
 Show-Lock ((Invoke-Admin GET '/lock').locked)
 try { Show-Whitelist (Invoke-Admin GET '/whitelist') } catch {}
 Load-Members
 if ($script:Current) { Open-Member $script:Current.member.id }
 Load-Log
 Show-Status "새로고침 완료 · 회원 $(@($ui.Members.ItemsSource).Count)명 · $((Get-Date).ToString('HH:mm:ss'))"
}
$ui.RefreshButton.Add_Click({ Invoke-Safe { Refresh-All } })
$Window.Add_KeyDown({ param($s, $e) if ($e.Key -eq 'F5' -and $ui.RefreshButton.IsEnabled) { Invoke-Safe { Refresh-All } } })
$ui.SearchButton.Add_Click({ Invoke-Safe { Load-Members } })
$ui.SearchBox.Add_KeyDown({ param($s, $e) if ($e.Key -eq 'Return') { Invoke-Safe { Load-Members } } })
$ui.Members.Add_SelectionChanged({
 Update-Selection
 $first = $ui.Members.SelectedItem
 if ($first -and (-not $script:Current -or $script:Current.member.id -ne $first.Id)) { Invoke-Safe { Open-Member $first.Id } }
})
$ui.NickSave.Add_Click({ Invoke-Safe { Set-Nickname } })
$ui.EmailCopy.Add_Click({ Invoke-Safe {
 if (-not $script:Current -or -not $script:Current.member.email) { return }
 [Windows.Clipboard]::SetText($script:Current.member.email)
 Show-Status "이메일을 복사했어요: $($script:Current.member.email)"
} })
# 계정 삭제: 두 번 확인한 뒤 지워요. 가방·스킬·장비·골드·친구까지 모두 사라지고 되돌릴 수 없어요.
# 접속 중이면 광장에서 바로 나가고, 같은 구글 계정으로 다시 로그인하면 새 계정으로 시작해요.
$ui.MemberDelete.Add_Click({ Invoke-Safe {
 if (-not $script:Current) { throw '회원을 먼저 고르세요.' }
 $m = $script:Current.member
 $nick = $(if ($m.nickname) { $m.nickname } else { '(닉네임 없음)' })
 $text = "이 계정을 삭제할까요?`n`n닉네임: $nick`n구글 이름: $($m.name)`n이메일: $($m.email)`n골드: $(Format-Gold $m.gold)`n`n가방·스킬·장비·골드·친구·퀘스트 기록이 모두 지워지고 되돌릴 수 없어요.$(if ($m.online) { "`n지금 접속 중이라 광장에서 바로 나가요." })"
 if ([Windows.MessageBox]::Show($Window, $text, '계정 삭제', 'YesNo', 'Warning', 'No') -ne 'Yes') { return }
 if ([Windows.MessageBox]::Show($Window, "정말로 '$nick' ($($m.email)) 계정을 지울까요? 마지막 확인이에요.", '계정 삭제 — 마지막 확인', 'YesNo', 'Stop', 'No') -ne 'Yes') { return }
 Show-Status '계정을 지우는 중…'
 [void](Invoke-Admin POST "/members/$($m.id)/delete" @{ confirm = $m.id })
 $script:Current = $null
 $ui.Members.SelectedItems.Clear()
 $ui.MemberTitle.Text = '왼쪽에서 회원을 고르세요'
 $ui.MemberEmail.Text = ''; $ui.MemberInfo.Text = ''
 $ui.EmailCopy.IsEnabled = $false; $ui.MemberDelete.IsEnabled = $false
 Load-Members
 Load-Log
 Show-Status "'$nick' 계정을 삭제했어요."
} })
$ui.GoldSet.Add_Click({ Invoke-Safe { Set-Gold 'set' (Get-Amount) } })
$ui.GoldAdd.Add_Click({ Invoke-Safe { Set-Gold 'add' (Get-Amount) } })
$ui.GoldTake.Add_Click({ Invoke-Safe { Set-Gold 'add' ('-' + (Get-Amount)) } })
$ui.WeaponSave.Add_Click({
 Invoke-Safe {
  if (-not $script:Current) { throw '회원을 먼저 고르세요.' }
  $ui.Weapons.CommitEdit(); $ui.Weapons.CommitEdit()
  $changed = 0
  foreach ($row in $ui.Weapons.ItemsSource.Table.Rows) {
   $stars = [int]$row['Stars']; $copies = [int]$row['Copies']
   if ("$stars/$copies" -eq $script:Original[$row['Id']]) { continue }
   [void](Invoke-Admin POST "/members/$($script:Current.member.id)/weapon" @{ weapon = $row['Id']; stars = $stars; copies = $copies })
   $changed++
  }
  Open-Member $script:Current.member.id
  Show-Status $(if ($changed) { "무기 ${changed}개 저장함" } else { '바뀐 무기가 없어요' })
 }
})
$ui.WeaponRemove.Add_Click({
 Invoke-Safe {
  $picked = $ui.Weapons.SelectedItem
  if (-not $script:Current -or -not $picked) { throw '빼앗을 무기를 표에서 고르세요.' }
  $row = [pscustomobject]@{ Id = $picked.Row['Id']; Name = $picked.Row['Name'] }
  if ($row.Id -eq 'fist') { throw '맨주먹은 뺄 수 없어요.' }
  [void](Invoke-Admin POST "/members/$($script:Current.member.id)/weapon" @{ weapon = $row.Id; stars = 0; copies = 0 })
  Open-Member $script:Current.member.id
  Show-Status "$($row.Name) 빼앗음"
 }
})
$ui.WeaponAdd.Add_Click({
 Invoke-Safe {
  if (-not $script:Current) { throw '회원을 먼저 고르세요.' }
  # 서버에 새 아이템이 배포됐을 수 있으니 목록과 회원 가방을 새로 받아 와요.
  Load-Catalog; Open-Member $script:Current.member.id
  $rows = New-Object Collections.ObjectModel.ObservableCollection[object]
  foreach ($w in $script:Catalog.weapons) {
   $have = $script:Current.weapons | Where-Object { $_.id -eq $w.id } | Select-Object -First 1
   $rows.Add([pscustomobject]@{ Type = 'weapon'; Id = $w.id; Kind = '무기'; Name = $w.name
    Detail = "최대 별 $($w.maxStars)$(if ($have) { " · 이미 $($have.copies)개 획득 (중복 획득 시 자동 성장)" } else { '' })" })
  }
  Add-ToMember (Show-Picker '무기 추가' $rows $true)
 }
})
function Add-Owned([string]$type, [string]$title, [string]$what) {
 Invoke-Safe {
  if (-not $script:Current) { throw '회원을 먼저 고르세요.' }
  # 서버에 새 아이템이 배포됐을 수 있으니 목록과 회원 가방을 새로 받아 와요.
  Load-Catalog; Open-Member $script:Current.member.id
  if (-not $script:Missing[$type].Count) { throw "이 회원은 $what 을(를) 이미 다 가지고 있어요." }
  Add-ToMember (Show-Picker $title $script:Missing[$type] $false)
 }
}
function Remove-Owned($grid, [string]$what) {
 Invoke-Safe {
  $picked = @($grid.SelectedItems)
  if (-not $script:Current -or -not $picked.Count) { throw "빼앗을 $what 을(를) 표에서 고르세요." }
  $names = ($picked | ForEach-Object { $_.Name }) -join ', '
  if ([Windows.MessageBox]::Show($Window, "$names 을(를) 빼앗을까요?", '빼앗기 확인', 'YesNo', 'Question') -ne 'Yes') { return }
  foreach ($item in $picked) { [void](Invoke-Admin POST "/members/$($script:Current.member.id)/remove" @{ kind = $item.Type; id = $item.Id }) }
  Open-Member $script:Current.member.id
  Show-Status "빼앗음: $names"
 }
}
$ui.SkillsAdd.Add_Click({ Add-Owned 'skill' '스킬 추가' '스킬' })
$ui.GearToolAdd.Add_Click({ Add-Owned 'Tool' '도구 추가' '도구' })
$ui.GearHatAdd.Add_Click({ Add-Owned 'Hat' '모자 추가' '모자' })
$ui.GearTopAdd.Add_Click({ Add-Owned 'Top' '의상 추가' '의상' })
$ui.GearCarAdd.Add_Click({ Add-Owned 'Car' '차 추가' '차' })
$ui.SkillsRemove.Add_Click({ Remove-Owned $ui.Skills '스킬' })
$ui.GearToolRemove.Add_Click({ Remove-Owned $ui.GearTool '도구' })
$ui.GearHatRemove.Add_Click({ Remove-Owned $ui.GearHat '모자' })
$ui.GearTopRemove.Add_Click({ Remove-Owned $ui.GearTop '의상' })
$ui.GearCarRemove.Add_Click({ Remove-Owned $ui.GearCar '차' })
# 광장 입장 잠금. 연결할 때 서버의 지금 상태를 읽어 와요.
function Show-Lock([bool]$locked) {
 $script:LockSync = $true
 $ui.LockBox.IsChecked = $locked
 $ui.LockBox.Foreground = $(if ($locked) { '#FFD447' } else { 'White' })
 $script:LockSync = $false
}
$ui.LockBox.Add_Click({
 Invoke-Safe {
  $want = [bool]$ui.LockBox.IsChecked
  $text = $(if ($want) { "광장 입장을 잠글까요?`n지금 광장에 있는 계정만 들어올 수 있게 돼요." } else { '광장 입장 잠금을 풀까요?' })
  if ([Windows.MessageBox]::Show($Window, $text, 'lock', 'YesNo', 'Question') -ne 'Yes') { Show-Lock (-not $want); return }
  Show-Lock ((Invoke-Admin POST '/lock' @{ locked = $want }).locked)
  Show-Status $(if ($ui.LockBox.IsChecked) { '광장 입장을 잠갔어요' } else { '광장 입장 잠금을 풀었어요' })
 }
 try { Show-Lock ((Invoke-Admin GET '/lock').locked) } catch {}
})
$ui.WeaponReset.Add_Click({ if ($script:Current) { Show-Account $script:Current } })
$ui.GiveButton.Add_Click({
 Invoke-Safe {
  $item = $ui.CatalogGrid.SelectedItem
  if (-not $item) { throw '목록에서 줄 것을 하나 고르세요.' }
  $ids = @($ui.Members.SelectedItems | ForEach-Object { $_.Id })
  if (-not $ids.Count) { throw '왼쪽에서 받을 회원을 고르세요. (Ctrl/Shift로 여러 명)' }
  $text = ($ui.GiveCount.Text -replace '[,\s]', '')
  if ($text -notmatch '^\d{1,13}$' -or $text -eq '0') { throw '개수(금액)는 1 이상의 숫자로 넣어 주세요.' }
  if ($item.Type -eq 'weapon' -and [long]$text -gt 20) { throw '무기는 한 번에 20개까지 줄 수 있어요.' }
  $count = $(if ($item.Type -eq 'gold') { $text } else { [int]$text })
  $label = $(if ($item.Type -eq 'gold') { "골드 $('{0:N0}' -f [decimal]$text)" } elseif ($item.Type -eq 'weapon') { "$($item.Name) × $text" } else { $item.Name })
  $answer = [Windows.MessageBox]::Show($Window, "$label 을(를) 회원 $($ids.Count)명에게 줄까요?", '주기 확인', 'YesNo', 'Question')
  if ($answer -ne 'Yes') { return }
  $results = (Invoke-Admin POST '/give' @{ members = $ids; kind = $item.Type; id = $item.Id; count = $count }).results
  $failed = @($results | Where-Object { -not $_.ok })
  Load-Members
  if ($script:Current) { Open-Member $script:Current.member.id }
  if ($failed.Count) { $reasons = (@($failed | ForEach-Object { Get-ErrorText $_.error 409 }) | Select-Object -Unique) -join "`n"
   Show-Error "$($results.Count - $failed.Count)명에게 줬고, $($failed.Count)명은 못 줬어요:`n$reasons" }
  else { Show-Status "$label → $($results.Count)명에게 줌" }
 }
})
function Show-PlazaActivity([bool]$More = $false) {
 $kind = @('','gold','death')[$ui.ActivityKind.SelectedIndex]
 $query = '/activity?kind=' + $kind + '&q=' + [uri]::EscapeDataString($ui.ActivitySearch.Text.Trim())
 $path = $query
 if ($More -and $script:ActivityFilter -eq $query) { $path += '&before=' + $script:ActivityCursor }
 $result = Invoke-Admin GET $path
 $rows = @(foreach ($entry in $result.rows) {
  $gold = $entry.kind -eq 'gold'
  [pscustomobject]@{
   At = ([datetime]$entry.at).ToLocalTime().ToString('yyyy-MM-dd HH:mm:ss')
   Kind = $(if ($gold) { '골드' } else { '사망' })
   Who = $entry.who; Killer = $entry.other_name
   Why = $(if ($entry.times -gt 1) { "$($entry.reason) · $($entry.times)회" } else { $entry.reason })
   Delta = $(if ($gold) { '{0:+#,0;-#,0;0}' -f [long]$entry.delta })
   Balance = $(if ($gold) { '{0:N0}' -f [long]$entry.balance })
   Uid = $entry.uid; OtherId = $entry.other_id
  }
 })
 $ui.ActivityGrid.ItemsSource = $rows
 $script:ActivityFilter = $query
 $ui.ActivityMore.IsEnabled = $rows.Count -eq 200
 if ($rows.Count) { $script:ActivityCursor = $result.rows[-1].id }
}
$ui.ActivityReload.Add_Click({ Invoke-Safe { Show-PlazaActivity } })
$ui.ActivityMore.Add_Click({ Invoke-Safe { Show-PlazaActivity $true } })
$ui.LogRefresh.Add_Click({ Invoke-Safe { Load-Log } })
$ui.MusicRefresh.Add_Click({ Invoke-Safe { Load-Music } })
$ui.MusicAdd.Add_Click({ Invoke-Safe { Edit-Music 'add' $ui.MusicLibrary.SelectedItem } })
$ui.MusicRemove.Add_Click({ Invoke-Safe { Edit-Music 'remove' $ui.MusicPlaylist.SelectedItem } })
$ui.MusicUp.Add_Click({ Invoke-Safe { Edit-Music 'move' $ui.MusicPlaylist.SelectedItem -1 } })
$ui.MusicDown.Add_Click({ Invoke-Safe { Edit-Music 'move' $ui.MusicPlaylist.SelectedItem 1 } })
$ui.MusicUpload.Add_Click({
 Invoke-Safe {
  if (-not $script:Base) { throw '먼저 서버에 연결해 주세요.' }
  $dialog = New-Object Microsoft.Win32.OpenFileDialog
  $dialog.Filter = 'MP3 음악 (*.mp3)|*.mp3'
  if (-not $dialog.ShowDialog($Window)) { return }
  $file = Get-Item -LiteralPath $dialog.FileName
  $title = $ui.MusicTitle.Text.Trim()
  if (-not $title) { $title = $file.BaseName }
  Show-Status 'MP3 파일을 올리는 중…'
  Show-Music (Invoke-Admin POST ('/music/upload?title=' + [Uri]::EscapeDataString($title)) $file)
  $ui.MusicTitle.Clear()
  Show-Status '노래 모음과 재생목록에 추가했어요.'
 }
})
# ---------- NPC ----------
# NPC 탭: 서버의 /npcs 목록을 왼쪽에, 고른 NPC(또는 새 NPC)의 설정을 오른쪽에. 저장하면 광장에 바로 반영돼요.
$script:NpcData = $null
$script:NpcId = $null
$script:NpcFilling = $false
$script:NpcQuestFilling = $false
$script:NpcQuestSlot = 0
$script:NpcQuestDrafts = @{}
$questStride = [long]4294967296
function Set-Options($combo, $rows) { $combo.DisplayMemberPath = 'Name'; $combo.SelectedValuePath = 'Id'; $combo.ItemsSource = @($rows) }
function Get-MapOptions($map) { @($map.PSObject.Properties | ForEach-Object { [pscustomobject]@{ Id = $_.Name; Name = $_.Value } }) }
function Show-Npcs($data, $select = $null) {
 $script:NpcData = $data
 $script:NpcFilling = $true
 Set-Options $ui.NpcLook @(@($data.looks) | ForEach-Object { [pscustomobject]@{ Id = $_.id; Name = $_.name } })
 Set-Options $ui.NpcAttitude (Get-MapOptions $data.attitudes)
 Set-Options $ui.NpcMove (Get-MapOptions $data.moves)
 Set-Options $ui.NpcQuestGoal (Get-MapOptions $data.goals)
 Set-Options $ui.NpcPose (Get-MapOptions $data.poses)
 Set-Options $ui.NpcQuestItem (Get-MapOptions $data.items)
 Set-Options $ui.NpcQuestGear (@([pscustomobject]@{Id='';Name='없음'}) + @(Get-MapOptions $data.questRewards | Sort-Object Name))
 Set-Options $ui.NpcWeapon @(@($data.weapons) | ForEach-Object { [pscustomobject]@{ Id = $_.id; Name = "$($_.name) (기본 공격력 $($_.damage))" } })
 $targets = @($data.npcs; $data.builtIn | ForEach-Object { $_.questHost }) | Where-Object { $_.def }
 Set-Options $ui.NpcQuestNpc @($targets | ForEach-Object { [pscustomobject]@{ Id = [int]$_.id; Name = "#$($_.id) $($_.def.name)" } })
 $shortAttitude = @{ gentle = '온화'; neutral = '중립'; hostile = '공격' }
 $rows = New-Object Collections.ObjectModel.ObservableCollection[object]
 foreach ($n in @($data.npcs)) {
  if (-not $n) { continue }
  $d = $n.def
  $state = $(if (-not $d.enabled) { '꺼둠' } elseif (-not $d.attackable) { '무적' } else { "체력 $($d.hp)" })
  $quests = @($d.quest; $d.quests) | Where-Object { $_ }
  if ($quests) { $state += " · 퀘스트 $(@($quests).Count)개" }
  $rows.Add([pscustomobject]@{ Id = [int]$n.id; Name = $d.name; Attitude = $shortAttitude[$d.attitude]; State = $state; Def = $d })
 }
 $made = $rows.Count
 # 게임에 원래 있는 NPC (센터 봇·시민봇·코코아 할머니…): 야외 고정 NPC만 위치를 수정할 수 있어요.
 $kinds = @{ clerk = '센터'; citizen = '시민봇'; grandma = '할머니'; bell = '구세군'; dummy = '허수아비' }
 foreach ($b in @($data.builtIn)) {
  if (-not $b) { continue }
  $rows.Add([pscustomobject]@{ Id = '기본'; Name = $b.name; Attitude = $kinds[$b.kind]; State = "($($b.x), $($b.z))"; Def = $null; BuiltIn = $b })
 }
 $ui.NpcList.ItemsSource = $rows
 $ui.NpcCount.Text = "  $made / $($data.limit)"
 $script:NpcFilling = $false
 $pick = $(if ($null -ne $select) { $rows | Where-Object { $_.Def -and $_.Id -eq [int]$select } | Select-Object -First 1 })
 if ($pick) { $ui.NpcList.SelectedItem = $pick; Fill-Npc $pick.Id $pick.Def }
 else { Clear-Npc }
}
function Load-Npcs($select = $null) {
 if (-not $script:Base) { throw '먼저 서버에 연결해 주세요.' }
 Show-Npcs (Invoke-Admin GET '/npcs') $select
}
function Update-QuestPanels {
 $ui.NpcQuestPanel.IsEnabled = [bool]$ui.NpcQuestOn.IsChecked
 $goal = $ui.NpcQuestGoal.SelectedValue
 $ui.NpcVisitPanel.Visibility = $(if ($goal -eq 'visit') { 'Visible' } else { 'Collapsed' })
 $ui.NpcTalkPanel.Visibility = $(if ($goal -eq 'talk') { 'Visible' } else { 'Collapsed' })
 $ui.NpcBringPanel.Visibility = $(if ($goal -eq 'bring') { 'Visible' } else { 'Collapsed' })
}
function Fill-Npc($id, $d) {
 $script:NpcId = $id
 $ui.NpcTitle.Text = $(if ($id) { "NPC #$id · $($d.name)" } else { '새 NPC (저장하면 만들어져요)' })
 $ui.NpcDelete.IsEnabled = [bool]$id
 $ui.NpcSave.IsEnabled = $true
 $ui.NpcQuestManage.IsEnabled = [bool]$id
 $ui.NpcSave.Content = '저장 (광장에 바로 반영)'
 $ui.NpcX.IsEnabled = $true; $ui.NpcZ.IsEnabled = $true; $ui.NpcWhere.IsEnabled = $true; $ui.NpcYaw.IsEnabled = $true
 foreach ($group in $ui.NpcTitle.Parent.Children) {
  if ($group -is [Windows.Controls.GroupBox] -and $group -ne $ui.NpcQuestForm) { $group.Visibility = 'Visible' }
 }
 $ui.NpcSize.Text = "$(if ($null -ne $d.size) { $d.size } else { 1 })"; $ui.NpcPose.SelectedValue = $(if ($d.pose) { $d.pose } else { 'stand' })
 $ui.NpcName.Text = $d.name; $ui.NpcLook.SelectedValue = $d.look; $ui.NpcEnabled.IsChecked = [bool]$d.enabled
 $ui.NpcX.Text = "$($d.x)"; $ui.NpcZ.Text = "$($d.z)"; $ui.NpcYaw.Text = "$($d.yaw)"
 $ui.NpcAttitude.SelectedValue = $d.attitude; $ui.NpcAttackable.IsChecked = [bool]$d.attackable
 $ui.NpcHp.Text = "$($d.hp)"; $ui.NpcWeapon.SelectedValue = $d.weapon; $ui.NpcDamage.Text = "$($d.damage)"
 $ui.NpcSight.Text = "$($d.sight)"; $ui.NpcRespawn.Text = "$($d.respawn)"
 $ui.NpcMove.SelectedValue = $d.move; $ui.NpcWander.Text = "$($d.wander)"; $ui.NpcPace.Text = "$($d.pace)"
 $ui.NpcLines.Text = (@($d.lines) | Where-Object { $_ }) -join "`r`n"
 $script:NpcQuestDrafts = @{0 = $d.quest}
 foreach ($extra in $d.quests) { if ($extra) { $script:NpcQuestDrafts[[int]$extra.slot] = $extra } }
 $script:NpcQuestSlot = 0
 Fill-Quest $d.quest
}
function Fill-Quest($q) {
 $ui.NpcQuestCode.Text = $(if (-not $script:NpcId) { '저장하면 코드가 생겨요.' }
  elseif ($script:NpcQuestSlot -eq 0) { "연결 코드  $script:NpcId" } else { "연결 코드  ${script:NpcId}:$script:NpcQuestSlot" })
 $ui.NpcQuestOn.IsChecked = [bool]$q -and -not $q.archived
 if (-not $q) { $q = [pscustomobject]@{ title = ''; text = ''; goal = 'visit'; x = 0; z = 0; radius = 4; npc = 0; item = 'marshmallowPerfect'; reward = 100; done = ''; ending = @() } }
 $ui.NpcQuestItem.SelectedValue = $(if ($q.item) { $q.item } else { 'marshmallowPerfect' })
 $ui.NpcQuestRepeat.IsChecked = [bool]$q.repeat
 $ui.NpcQuestEnding.Text = (@($q.ending) | Where-Object { $_ }) -join "`r`n"
 $ui.NpcQuestTitle.Text = $q.title; $ui.NpcQuestText.Text = $q.text; $ui.NpcQuestGoal.SelectedValue = $q.goal
 $ui.NpcQuestX.Text = "$($q.x)"; $ui.NpcQuestZ.Text = "$($q.z)"; $ui.NpcQuestRadius.Text = "$($q.radius)"
 $ui.NpcQuestNpc.SelectedValue = [int]$q.npc; $ui.NpcQuestReward.Text = "$($q.reward)"; $ui.NpcQuestDone.Text = $q.done
 $ui.NpcQuestGear.SelectedValue = [string]$q.rewardItem
 $ui.NpcQuestLocked.Text = [string]$q.locked; $ui.NpcQuestProgress.Text = [string]$q.progress
 $ui.NpcQuestRequires.Text = (@($q.requires) | Where-Object { $_ } | ForEach-Object {
  $id = [long]$_ % $questStride
  $slot = [Math]::Floor([long]$_ / $questStride)
  if ($slot) { "${id}:$slot" } else { "$id" }
 }) -join ', '
 Update-QuestPanels
}
# 실외 고정 NPC의 X와 Z만 수정합니다.
function Show-BuiltInNpc($b) {
 Fill-Npc $null ([pscustomobject]@{ name = $b.name; look = 'robot'; enabled = $true; x = $b.x; z = $b.z; yaw = 0; attitude = 'gentle'; attackable = $true; hp = 200
  weapon = 'fist'; damage = 15; sight = 16; respawn = 10; move = 'stand'; wander = 6; pace = 0.6; lines = @(); quest = $null })
 $canMove = [bool]$b.editable
 $ui.NpcTitle.Text = "기본 NPC · $($b.name) — $($b.where)" + $(if ($canMove) { ' · X와 Z만 수정할 수 있어요.' } else { ' (읽기 전용)' })
 foreach ($group in $ui.NpcTitle.Parent.Children) { if ($group -is [Windows.Controls.GroupBox] -and $group.Header -ne '위치') { $group.Visibility = 'Collapsed' } }
 $ui.NpcX.IsEnabled = $canMove; $ui.NpcZ.IsEnabled = $canMove; $ui.NpcWhere.IsEnabled = $canMove; $ui.NpcYaw.IsEnabled = $false
 $ui.NpcSave.Content = '위치 저장'; $ui.NpcSave.IsEnabled = $canMove; $ui.NpcDelete.IsEnabled = $false
 $ui.NpcQuestManage.IsEnabled = $b.kind -eq 'clerk'
}
function Clear-Npc {
 $script:NpcFilling = $true; $ui.NpcList.SelectedItem = $null; $script:NpcFilling = $false
 Fill-Npc $null ([pscustomobject]@{ name = ''; look = 'robot'; enabled = $true; x = 0; z = 0; yaw = 0; attitude = 'neutral'; attackable = $true; hp = 200
  weapon = 'fist'; damage = 15; sight = 16; respawn = 10; move = 'stand'; wander = 6; pace = 0.6; lines = @(); quest = $null })
}
function Read-Number($box, [string]$what) {
 $text = $box.Text.Trim(); $value = 0.0
 if (-not [double]::TryParse($text, [Globalization.NumberStyles]::Float, [Globalization.CultureInfo]::InvariantCulture, [ref]$value)) { throw "$what 칸에 숫자를 넣어 주세요. (지금: '$text')" }
 return $value
}
function Read-Npc {
 if (-not $ui.NpcName.Text.Trim()) { throw '이름을 넣어 주세요.' }
 $lines = @($ui.NpcLines.Text -split "`r?`n" | ForEach-Object { $_.Trim() } | Where-Object { $_ })
 $def = [ordered]@{
  name = $ui.NpcName.Text.Trim(); look = $ui.NpcLook.SelectedValue; enabled = [bool]$ui.NpcEnabled.IsChecked
  x = (Read-Number $ui.NpcX 'X'); z = (Read-Number $ui.NpcZ 'Z'); yaw = (Read-Number $ui.NpcYaw '방향')
  attitude = $ui.NpcAttitude.SelectedValue; attackable = [bool]$ui.NpcAttackable.IsChecked
  hp = [int](Read-Number $ui.NpcHp '체력'); weapon = $ui.NpcWeapon.SelectedValue; damage = [int](Read-Number $ui.NpcDamage '공격력')
  sight = (Read-Number $ui.NpcSight '시야'); respawn = [int](Read-Number $ui.NpcRespawn '되살아남')
  move = $ui.NpcMove.SelectedValue; wander = (Read-Number $ui.NpcWander '산책 반경'); pace = (Read-Number $ui.NpcPace '걷는 빠르기')
  size = (Read-Number $ui.NpcSize '크기'); pose = $ui.NpcPose.SelectedValue
  lines = $lines
 }
 $quests = Get-QuestDraft
 $def.quest = $quests.quest; $def.quests = $quests.quests
 return $def
}
function Get-QuestDraft {
 return @{ quest = $script:NpcQuestDrafts[0]; quests = @(foreach ($slot in ($script:NpcQuestDrafts.Keys | Sort-Object)) {
  $draft = $script:NpcQuestDrafts[$slot]
  if ($slot -gt 0 -and $draft) {
   $copy = [ordered]@{slot = $slot}
   if ($draft -is [Collections.IDictionary]) { foreach ($key in $draft.Keys) { if ($key -ne 'slot') { $copy[$key] = $draft[$key] } } }
   else { foreach ($prop in $draft.PSObject.Properties) { if ($prop.Name -ne 'slot') { $copy[$prop.Name] = $prop.Value } } }
   $copy
  }
 }) }
}
function Read-Quest {
 if (-not $ui.NpcQuestOn.IsChecked) {
  $prior=$script:NpcQuestDrafts[$script:NpcQuestSlot]
  if (-not $prior.title) { return }
  $paused=[ordered]@{archived=$true}
  if ($prior -is [Collections.IDictionary]) {
   foreach($key in $prior.Keys){if($key -ne 'archived' -and $key -ne 'slot'){$paused[$key]=$prior[$key]}}
  } else {
   foreach($prop in $prior.PSObject.Properties){if($prop.Name -ne 'archived' -and $prop.Name -ne 'slot'){$paused[$prop.Name]=$prop.Value}}
  }
  return $paused
 }
 if ($ui.NpcQuestOn.IsChecked) {
  $goal = $ui.NpcQuestGoal.SelectedValue
  $target = 0
  if ($goal -eq 'talk') {
   if ($null -eq $ui.NpcQuestNpc.SelectedValue) { throw '퀘스트에서 말 걸 NPC를 고르세요.' }
   $target = [int]$ui.NpcQuestNpc.SelectedValue
   if ($script:NpcId -and $target -eq [int]$script:NpcId) { throw '말 걸 NPC는 이 NPC가 아닌 다른 NPC여야 해요.' }
  }
  $requires = @(foreach ($code in ($ui.NpcQuestRequires.Text -split '[,\s]+' | Where-Object { $_ })) {
   if ($code -notmatch '^([1-9][0-9]{0,8})(?::([0-9]|[1-5][0-9]|60))?$') { throw "선행 퀘스트 코드 '$code' 형식을 확인해 주세요. 예: 12, 8:2" }
   [long]$Matches[1] + $questStride * [long]$Matches[2]
  })
  return [ordered]@{ title = $ui.NpcQuestTitle.Text.Trim(); text = $ui.NpcQuestText.Text.Trim(); goal = $goal
   x = $(if ($goal -eq 'visit') { Read-Number $ui.NpcQuestX '목표 X' } else { 0 }); z = $(if ($goal -eq 'visit') { Read-Number $ui.NpcQuestZ '목표 Z' } else { 0 })
   radius = $(if ($goal -eq 'visit') { Read-Number $ui.NpcQuestRadius '도착 범위' } else { 4 }); npc = $target
   reward = [int](Read-Number $ui.NpcQuestReward '보상 골드'); done = $ui.NpcQuestDone.Text.Trim()
   rewardItem = [string]$ui.NpcQuestGear.SelectedValue; requires = $requires
   progress = $ui.NpcQuestProgress.Text.Trim(); locked = $ui.NpcQuestLocked.Text.Trim()
   item = $(if ($goal -eq 'bring') { $ui.NpcQuestItem.SelectedValue } else { '' }); repeat = [bool]$ui.NpcQuestRepeat.IsChecked
   ending = @($ui.NpcQuestEnding.Text -split "`r?`n" | ForEach-Object { $_.Trim() } | Where-Object { $_ }) }
 }
}
function Get-Where {
 $who = $ui.NpcWho.Text.Trim()
 if (-not $who) { throw '위치 칸 옆에 광장에 있는 사람의 닉네임을 넣어 주세요.' }
 return Invoke-Admin GET ('/where?name=' + [Uri]::EscapeDataString($who))
}
$ui.NpcNew.Add_Click({ Invoke-Safe { if (-not $script:NpcData) { Load-Npcs }; Clear-Npc; $ui.NpcName.Focus() } })
$ui.NpcRefresh.Add_Click({ Invoke-Safe { Load-Npcs $script:NpcId } })
$ui.NpcList.Add_SelectionChanged({
 if ($script:NpcFilling) { return }
 $row = $ui.NpcList.SelectedItem
 if ($row -and $row.BuiltIn) { Show-BuiltInNpc $row.BuiltIn }
 elseif ($row) { Fill-Npc $row.Id $row.Def }
})
$ui.NpcQuestOn.Add_Click({ Update-QuestPanels })
$ui.NpcQuestGoal.Add_SelectionChanged({ Update-QuestPanels })
function Save-QuestSelection {
 if ($script:NpcQuestSlot -ge 0) { $script:NpcQuestDrafts[$script:NpcQuestSlot] = Read-Quest }
}
function Select-QuestRequirements {
 $choices = @(foreach ($row in @($script:NpcData.npcs; $script:NpcData.builtIn | ForEach-Object { $_.questHost })) {
  if (-not $row -or $row.id -eq $script:NpcId) { continue }
  foreach ($q in @($row.def.quest; $row.def.quests)) {
   if (-not $q -or $q.repeat -or $q.archived) { continue }
   $code = $(if ($q.slot) { "$($row.id):$($q.slot)" } else { "$($row.id)" })
   [pscustomobject]@{Code=$code;Label="$($row.def.name) · $($q.title)  [$code]"}
  }
 })
 foreach ($slot in $script:NpcQuestDrafts.Keys) {
  $q=$script:NpcQuestDrafts[$slot]
  if (-not $script:NpcId -or $slot -eq $script:NpcQuestSlot -or -not $q.title -or $q.repeat -or $q.archived) { continue }
  $code=$(if ($slot) { "${script:NpcId}:$slot" } else { "$script:NpcId" })
  $choices += [pscustomobject]@{Code=$code;Label="이 NPC · $($q.title)  [$code]"}
 }
 $dialog=New-Object Windows.Window
 $dialog.Owner=$script:QuestWindow; $dialog.Title='선행 퀘스트 선택'; $dialog.Width=530; $dialog.Height=460
 $dialog.WindowStartupLocation='CenterOwner'
 $panel=New-Object Windows.Controls.DockPanel; $panel.Margin='12'
 $ok=New-Object Windows.Controls.Button; $ok.Content='선택 적용'; $ok.IsDefault=$true
 $ok.Add_Click({ [Windows.Window]::GetWindow($this).DialogResult=$true })
 [Windows.Controls.DockPanel]::SetDock($ok,'Bottom'); [void]$panel.Children.Add($ok)
 $list=New-Object Windows.Controls.ListBox
 $list.SelectionMode='Multiple'; $list.DisplayMemberPath='Label'; $list.ItemsSource=@($choices | Sort-Object Label)
 $current=$ui.NpcQuestRequires.Text -split '[,\s]+'
 foreach($choice in $list.Items){if($current -contains $choice.Code){[void]$list.SelectedItems.Add($choice)}}
 [void]$panel.Children.Add($list); $dialog.Content=$panel
 if($dialog.ShowDialog()){
  if($list.SelectedItems.Count -gt 8){throw '선행 퀘스트는 최대 8개예요.'}
  $ui.NpcQuestRequires.Text=($list.SelectedItems | ForEach-Object {$_.Code}) -join ', '
 }
}
$ui.NpcQuestPickRequires.Add_Click({
 try { Select-QuestRequirements } catch { $script:QuestStatus.Text=$_.Exception.Message }
})
function Update-QuestList([int]$selected) {
 $script:NpcQuestFilling = $true
 Set-Options $script:QuestList @($script:NpcQuestDrafts.Keys | Where-Object { $script:NpcQuestDrafts[$_] -or $_ -eq $selected } | Sort-Object | ForEach-Object {
  $draft = $script:NpcQuestDrafts[$_]
  $title = $(if ($draft.title) { $draft.title } else { '새 퀘스트' })
  if ($draft.archived) { $title += ' · 중지' }
  [pscustomobject]@{Id=$_;Name="$_  $title"}
 })
 $script:QuestList.SelectedValue = $selected
 $script:NpcQuestFilling = $false
 $script:NpcQuestSlot = $selected
 $ui.NpcQuestForm.Visibility = $(if ($selected -ge 0) { 'Visible' } else { 'Collapsed' })
 if ($selected -ge 0) { Fill-Quest $script:NpcQuestDrafts[$selected] }
}
function Show-QuestManager {
 $row = $ui.NpcList.SelectedItem
 $script:QuestHost = $row.BuiltIn.key
 $id = $script:NpcId
 if ($script:QuestHost) {
  $script:NpcId = $row.BuiltIn.questHost.id
  $d = $row.BuiltIn.questHost.def
 } else { $d = $row.Def }
 $script:NpcQuestDrafts = @{}
 if ($d.quest) { $script:NpcQuestDrafts[0] = $d.quest }
 foreach ($q in $d.quests) { if ($q) { $script:NpcQuestDrafts[[int]$q.slot] = $q } }
 $parent = $ui.NpcQuestForm.Parent
 $index = $parent.Children.IndexOf($ui.NpcQuestForm)
 $parent.Children.Remove($ui.NpcQuestForm)
 $script:QuestWindow = New-Object Windows.Window
 $script:QuestWindow.Owner = $Window
 $script:QuestWindow.Title = "$($row.Name) · 퀘스트 관리"
 $script:QuestWindow.Width = 960; $script:QuestWindow.Height = 690
 $script:QuestWindow.WindowStartupLocation = 'CenterOwner'
 $layout = New-Object Windows.Controls.DockPanel; $layout.Margin = '14'
 $footer = New-Object Windows.Controls.StackPanel
 [Windows.Controls.DockPanel]::SetDock($footer,'Bottom'); [void]$layout.Children.Add($footer)
 $script:QuestStatus = New-Object Windows.Controls.TextBlock
 $script:QuestStatus.TextWrapping = 'Wrap'; [void]$footer.Children.Add($script:QuestStatus)
 $save = New-Object Windows.Controls.Button; $save.Content = '퀘스트 저장'; $save.HorizontalAlignment = 'Right'
 [void]$footer.Children.Add($save)
 $side = New-Object Windows.Controls.DockPanel; $side.Width = 240; $side.Margin = '0,0,12,0'
 [Windows.Controls.DockPanel]::SetDock($side,'Left'); [void]$layout.Children.Add($side)
 $add = New-Object Windows.Controls.Button; $add.Content = '+ 퀘스트 추가'
 [Windows.Controls.DockPanel]::SetDock($add,'Top'); [void]$side.Children.Add($add)
 $script:QuestList = New-Object Windows.Controls.ListBox; [void]$side.Children.Add($script:QuestList)
 $scroll = New-Object Windows.Controls.ScrollViewer; $scroll.VerticalScrollBarVisibility = 'Auto'
 $scroll.Content = $ui.NpcQuestForm; [void]$layout.Children.Add($scroll)
 $script:QuestWindow.Content = $layout
 $script:QuestList.Add_SelectionChanged({
  if ($script:NpcQuestFilling -or $null -eq $script:QuestList.SelectedValue) { return }
  $slot = [int]$script:QuestList.SelectedValue
  $old = $script:NpcQuestSlot
  try { Save-QuestSelection; Update-QuestList $slot }
  catch {
   $script:NpcQuestFilling = $true; $script:QuestList.SelectedValue = $old; $script:NpcQuestFilling = $false
   $script:QuestStatus.Text = $_.Exception.Message
  }
 })
 $add.Add_Click({
  try {
   Save-QuestSelection
   $slot = 0
   if ($script:NpcQuestDrafts.Count) { $slot = [int]($script:NpcQuestDrafts.Keys | Measure-Object -Maximum).Maximum + 1 }
   if ($slot -gt [int]$script:NpcData.maxQuestSlot) { throw '이 NPC의 퀘스트 칸이 모두 찼어요.' }
   $script:NpcQuestDrafts[$slot] = [ordered]@{goal='visit';x=0;z=0;radius=4;reward=0}
   Update-QuestList $slot; [void]$ui.NpcQuestTitle.Focus()
  } catch { $script:QuestStatus.Text = $_.Exception.Message }
 })
 $save.Add_Click({
  try {
   Save-QuestSelection
   $path = $(if ($script:QuestHost) { "/npcs/clerk/$($script:QuestHost)/quests" } else { "/npcs/$($script:NpcId)/quests" })
   $script:QuestSaved = Invoke-Admin POST $path (Get-QuestDraft)
   $script:QuestWindow.Close()
  } catch { $script:QuestStatus.Text = $_.Exception.Message }
 })
 $script:QuestSaved = $null
 try {
  $first = $script:NpcQuestDrafts.Keys | Sort-Object | Select-Object -First 1
  Update-QuestList $(if ($null -eq $first) { -1 } else { $first })
  [void]$script:QuestWindow.ShowDialog()
 } finally {
  $scroll.Content = $null
  $ui.NpcQuestForm.Visibility = 'Collapsed'
  $parent.Children.Insert($index,$ui.NpcQuestForm)
 }
 if ($script:QuestSaved) {
  Show-Npcs $script:QuestSaved $id
  if ($script:QuestHost) {
   $ui.NpcList.SelectedItem = $ui.NpcList.ItemsSource | Where-Object { $_.BuiltIn.key -eq $script:QuestHost } | Select-Object -First 1
  }
  Show-Status '퀘스트를 저장하고 광장에 반영했어요.'
 } elseif ($row.BuiltIn) { Show-BuiltInNpc $row.BuiltIn }
 else { Fill-Npc $row.Id $row.Def }
}
$ui.NpcQuestManage.Add_Click({ Invoke-Safe { Show-QuestManager } })
$ui.NpcSave.Add_Click({
 Invoke-Safe {
  if (-not $script:Base) { throw '먼저 서버에 연결해 주세요.' }
  $row = $ui.NpcList.SelectedItem
  if ($row -and $row.BuiltIn) {
   $b = $row.BuiltIn
   if (-not $b.editable) { throw '위치를 바꿀 수 없는 NPC예요.' }
   $point = @{ x = (Read-Number $ui.NpcX 'X'); z = (Read-Number $ui.NpcZ 'Z') }
   $updated = Invoke-Admin POST "/npcs/fixed/$($b.kind)" $point
   Show-Npcs $updated
   $ui.NpcList.SelectedItem = ($ui.NpcList.ItemsSource | Where-Object { $_.BuiltIn -and $_.BuiltIn.kind -eq $b.kind } | Select-Object -First 1)
   Show-Status "$($b.name) 위치를 저장하고 광장에 반영했어요."
   return
  }
  $def = Read-Npc
  $result = $(if ($script:NpcId) { Invoke-Admin POST "/npcs/$($script:NpcId)" $def } else { Invoke-Admin POST '/npcs' $def })
  Show-Npcs $result $result.id
  Show-Status "NPC 저장함: $($def.name) (광장에 바로 반영)"
 }
})
$ui.NpcDelete.Add_Click({
 Invoke-Safe {
  if (-not $script:NpcId) { throw '지울 NPC를 왼쪽에서 고르세요.' }
  $name = $ui.NpcName.Text
  if ([Windows.MessageBox]::Show($Window, "NPC #$($script:NpcId) $name 을(를) 지울까요?`n광장에서 바로 사라지고, 이 NPC의 퀘스트 기록도 지워져요.", 'NPC 지우기', 'YesNo', 'Question') -ne 'Yes') { return }
  Show-Npcs (Invoke-Admin POST "/npcs/$($script:NpcId)/delete" @{})
  Show-Status "NPC 지움: $name"
 }
})
$ui.NpcWhere.Add_Click({ Invoke-Safe { $at = Get-Where; $ui.NpcX.Text = "$($at.x)"; $ui.NpcZ.Text = "$($at.z)"; $ui.NpcYaw.Text = "$($at.yaw)"; Show-Status "$($at.name) 위치: ($($at.x), $($at.z))" } })
$ui.NpcQuestWhere.Add_Click({ Invoke-Safe { $at = Get-Where; $ui.NpcQuestX.Text = "$($at.x)"; $ui.NpcQuestZ.Text = "$($at.z)"; Show-Status "퀘스트 목표: $($at.name) 위치 ($($at.x), $($at.z))" } })
$ui.Tabs.Add_SelectionChanged({
 param($s, $e)
 if ($e.OriginalSource -ne $ui.Tabs -or -not $script:Base) { return }
 if ($ui.Tabs.SelectedItem -eq $ui.MusicTab) { Invoke-Safe { Load-Music } }
 elseif ($ui.Tabs.SelectedItem -eq $ui.ActivityTab) { Invoke-Safe { Show-PlazaActivity } }
 elseif ($ui.Tabs.SelectedIndex -eq 2) { Invoke-Safe { Load-Log } }
 elseif ($ui.Tabs.SelectedItem -eq $ui.NpcTab) { Invoke-Safe { Load-Npcs $script:NpcId } }
 elseif ($ui.Tabs.SelectedItem -eq $ui.WhiteTab) { Invoke-Safe { Load-Whitelist } }
 elseif ($ui.Tabs.SelectedItem -eq $ui.SettingsTab) { Invoke-Safe { Load-Settings } }
 elseif ($ui.Tabs.SelectedItem -eq $ui.GachaTab) { Invoke-Safe { if (-not $script:GachaDrafts.Count) { Load-Gacha } } }
})
# 캡슐 뽑기. 왼쪽·오른쪽의 수정 중인 값은 따로 보관한다.
$script:GachaDrafts = @{}
$script:GachaCatalog = @()
$script:GachaSide = $null
function Install-GachaDraft($machine) {
 $rows = New-Object Collections.ObjectModel.ObservableCollection[object]
 foreach ($prize in $machine.prizes) {
  $entry = $script:GachaCatalog | Where-Object { $_.Kind -eq $prize.kind -and $_.Id -eq $prize.id } | Select-Object -First 1
  $rows.Add([pscustomobject]@{ Kind=$prize.kind; Id=$prize.id; Name=$prize.name; Category=$entry.Category; Amount="$($prize.amount)"; Weight="$($prize.weight)" })
 }
 $script:GachaDrafts[$machine.machine] = [pscustomobject]@{ Revision=$machine.revision; Price="$($machine.price)"; Prizes=$rows }
}
function Show-GachaMachine {
 $side = [string]$ui.GachaMachine.SelectedItem.Tag
 $draft = $script:GachaDrafts[$side]
 if (-not $draft) { return }
 $script:GachaSide = $null
 $ui.GachaPrice.Text = $draft.Price
 $ui.GachaPrizes.ItemsSource = $draft.Prizes
 $script:GachaSide = $side
}
function Load-Gacha {
 $state = Invoke-Admin GET '/gacha'
 $script:GachaCatalog = @($state.catalog | ForEach-Object {
  [pscustomobject]@{ Kind=$_.kind; Id=$_.id; Name=$_.name; Category=$_.category; Label="[$($_.category)] $($_.name)" }
 })
 $ui.GachaPrize.ItemsSource = $script:GachaCatalog
 $script:GachaDrafts = @{}
 foreach ($machine in $state.machines) { Install-GachaDraft $machine }
 Show-GachaMachine
}
function Read-GachaNumber($text,[long]$min,[long]$max,[string]$label) {
 $clean = ([string]$text -replace '[,\s]','')
 [long]$value = 0
 if ($clean -notmatch '^\d+$' -or -not [long]::TryParse($clean,[ref]$value) -or $value -lt $min -or $value -gt $max) {
  throw "$label 값은 $min ~ $max 사이의 정수여야 해요."
 }
 return $value
}
$ui.GachaMachine.Add_SelectionChanged({ Show-GachaMachine })
$ui.GachaPrice.Add_TextChanged({
 if ($script:GachaSide) { $script:GachaDrafts[$script:GachaSide].Price = $ui.GachaPrice.Text }
})
$ui.GachaRefresh.Add_Click({ Invoke-Safe { Load-Gacha } })
$ui.GachaAdd.Add_Click({ Invoke-Safe {
 $entry = $ui.GachaPrize.SelectedItem
 if (-not $entry -or -not $script:GachaSide) { throw '먼저 기계와 장비를 골라 주세요.' }
 $rows = $script:GachaDrafts[$script:GachaSide].Prizes
 $amount = if ($entry.Kind -eq 'gold') { '100' } else { '1' }
 if (@($rows | Where-Object { $_.Kind -eq $entry.Kind -and $_.Id -eq $entry.Id -and $_.Amount -eq $amount }).Count) {
  throw '이미 같은 경품과 수량이 있어요. 기존 줄을 수정해 주세요.'
 }
 $row = [pscustomobject]@{ Kind=$entry.Kind; Id=$entry.Id; Name=$entry.Name; Category=$entry.Category; Amount=$amount; Weight='1' }
 $rows.Add($row)
 $ui.GachaPrizes.SelectedItem = $row
} })
$ui.GachaRemove.Add_Click({
 $row = $ui.GachaPrizes.SelectedItem
 if ($row -and $script:GachaSide) { [void]$script:GachaDrafts[$script:GachaSide].Prizes.Remove($row) }
})
$ui.GachaSave.Add_Click({ Invoke-Safe {
 if (-not $script:GachaSide) { throw '먼저 서버에 연결하고 기계를 골라 주세요.' }
 [void]$ui.GachaPrizes.CommitEdit([System.Windows.Controls.DataGridEditingUnit]::Row,$true)
 $side = $script:GachaSide
 $draft = $script:GachaDrafts[$side]
 $price = Read-GachaNumber $draft.Price 0 1000000000 '이용 금액'
 $prizes = @($draft.Prizes | ForEach-Object {
  $max = switch ($_.Kind) { 'gold' { 1000000000 }; 'weapon' { 20 }; default { 1 } }
  @{ kind=$_.Kind; id=$_.Id; amount=(Read-GachaNumber $_.Amount 1 $max "$($_.Name) 수량"); weight=(Read-GachaNumber $_.Weight 1 10000 "$($_.Name) 비중") }
 })
 $saved = Invoke-Admin POST "/gacha/$side" @{ revision=$draft.Revision; price=$price; prizes=$prizes }
 Install-GachaDraft ($saved.machines | Where-Object { $_.machine -eq $side })
 Show-GachaMachine
 Show-Status "$($ui.GachaMachine.SelectedItem.Content) · $(Format-Gold $price) · 경품 $($prizes.Count)개 저장했어요."
} })
# 게임 설정 탭: 비서봇 고용비와 촌장봇 첫 선물.
$script:ChiefGiftRevision = $null
function Show-ChiefGift($config) {
 $ui.ChiefGiftEnabled.IsChecked = [bool]$config.enabled
 $ui.ChiefGiftLine.Text = [string]$config.line
 $ui.ChiefGiftItem.SelectedValue = [string]$config.item
 $ui.ChiefGiftNewCampaign.IsChecked = $false
 $ui.ChiefGiftCampaign.Text = "현재 행사 $($config.campaign) · 같은 행사에서 계정당 한 번 지급"
 $script:ChiefGiftRevision = [int]$config.revision
}
function Load-ChiefGift {
 $script:ChiefGiftRevision = $null
 $state = Invoke-Admin GET '/chief-gift'
 $ui.ChiefGiftItem.ItemsSource = @($state.items | ForEach-Object { [pscustomobject]@{ Id = $_.id; Label = "$($_.kind) · $($_.name)" } })
 Show-ChiefGift $state.config
}
# 자동차 가게: one row per car that could be sold; the ones ticked are sold, in this order.
function Show-Dealer($state) {
 $rows = New-Object Collections.ObjectModel.ObservableCollection[object]
 foreach ($item in @($state.items)) {
  $sold = @($state.goods | Where-Object { $_.item -eq $item.id })[0]
  $rows.Add([pscustomobject]@{ Id = $item.id; Name = $item.name; Sell = [bool]$sold; Price = $(if ($sold) { "$($sold.price)" } else { '' }) })
 }
 $ui.DealerGoods.ItemsSource = $rows
}
function Load-Dealer { Show-Dealer (Invoke-Admin GET '/dealer') }
# 상점 판매 목록: one row per thing the chosen shop may sell; the ticked ones are sold.
function Show-Shops($state) {
 $script:ShopState = $state
 $picked = $ui.ShopPick.SelectedValue
 $ui.ShopPick.ItemsSource = @($state.shops | ForEach-Object { [pscustomobject]@{ Id = $_.id; Name = $_.name } })
 $ui.ShopPick.SelectedValue = $(if ($picked) { $picked } else { 'mart' })
 Show-ShopRows
}
function Show-ShopRows {
 $shop = @($script:ShopState.shops | Where-Object { $_.id -eq $ui.ShopPick.SelectedValue })[0]
 $rows = New-Object Collections.ObjectModel.ObservableCollection[object]
 if ($shop) {
  foreach ($item in @($shop.catalog)) {
   $sold = @($shop.goods | Where-Object { $_.kind -eq $item.kind -and $_.item -eq $item.id })[0]
   $rows.Add([pscustomobject]@{ Kind = $item.kind; Id = $item.id; Category = $item.category; Name = $item.name; Sell = [bool]$sold; Price = $(if ($sold) { "$($sold.price)" } else { '' }) })
  }
 }
 $ui.ShopGoods.ItemsSource = $rows
}
function Load-Shops { Show-Shops (Invoke-Admin GET '/shops') }
# 부동산: each home's price, whether it is for sale, its owner and how many guests.
function Show-Homes($state) {
 $rows = New-Object Collections.ObjectModel.ObservableCollection[object]
 foreach ($h in @($state.homes)) {
  $rows.Add([pscustomobject]@{ Home = $h.home; Label = $h.label; Sell = [bool]$h.forSale; Price = "$($h.price)"; Owner = $(if ($h.owner) { "$($h.ownerName)" } else { '-' }); Guests = "$(@($h.guests).Count)" })
 }
 $ui.HomeGrid.ItemsSource = $rows
}
function Load-Homes { Show-Homes (Invoke-Admin GET '/homes') }
function Load-Settings {
 if (-not $script:Base) { throw '먼저 서버에 연결해 주세요.' }
 $ui.AssistantPrice.Text = "$((Invoke-Admin GET '/settings').assistantPrice)"
 Load-ChiefGift
 Load-Dealer
 Load-Shops
 Load-Homes
}
$ui.ShopPick.Add_SelectionChanged({ if ($script:ShopState) { Show-ShopRows } })
$ui.ShopReload.Add_Click({ Invoke-Safe { if (-not $script:Base) { throw '먼저 서버에 연결해 주세요.' }; Load-Shops } })
$ui.ShopSave.Add_Click({ Invoke-Safe {
 if (-not $script:Base) { throw '먼저 서버에 연결해 주세요.' }
 $shop = $ui.ShopPick.SelectedValue
 if (-not $shop) { throw '가게를 골라 주세요.' }
 [void]$ui.ShopGoods.CommitEdit([System.Windows.Controls.DataGridEditingUnit]::Row,$true)
 $goods = @($ui.ShopGoods.ItemsSource | Where-Object { $_.Sell } | ForEach-Object {
  @{ kind = $_.Kind; item = $_.Id; price = (Read-GachaNumber $_.Price 0 1000000000 "$($_.Name) 가격") }
 })
 Show-Shops (Invoke-Admin POST "/shops/$shop" @{ goods = $goods })
 Show-Status "$($ui.ShopPick.Text): 물건 $($goods.Count)가지를 팔도록 저장했어요."
} })
$ui.HomeReload.Add_Click({ Invoke-Safe { if (-not $script:Base) { throw '먼저 서버에 연결해 주세요.' }; Load-Homes } })
$ui.HomeSave.Add_Click({ Invoke-Safe {
 if (-not $script:Base) { throw '먼저 서버에 연결해 주세요.' }
 [void]$ui.HomeGrid.CommitEdit([System.Windows.Controls.DataGridEditingUnit]::Row,$true)
 $row = $ui.HomeGrid.SelectedItem
 if (-not $row) { throw '저장할 집을 표에서 골라 주세요.' }
 $price = Read-GachaNumber $row.Price 0 1000000000 "$($row.Label) 가격"
 Show-Homes (Invoke-Admin POST '/homes' @{ home = $row.Home; price = $price; forSale = [bool]$row.Sell })
 Show-Status "$($row.Label): $price G, $(if ($row.Sell) { '판매 중' } else { '판매 중지' })로 저장했어요."
} })
$ui.HomeRelease.Add_Click({ Invoke-Safe {
 if (-not $script:Base) { throw '먼저 서버에 연결해 주세요.' }
 $row = $ui.HomeGrid.SelectedItem
 if (-not $row) { throw '주인을 해제할 집을 표에서 골라 주세요.' }
 if ($row.Owner -eq '-') { throw "$($row.Label)은(는) 주인이 없어요." }
 $answer = [Windows.MessageBox]::Show("$($row.Label)의 주인($($row.Owner))을 해제하고 다시 매물로 돌릴까요? 골드는 돌려주지 않아요.", '주인 해제', 'YesNo', 'Warning')
 if ($answer -ne 'Yes') { return }
 Show-Homes (Invoke-Admin POST '/homes/release' @{ home = $row.Home })
 Show-Status "$($row.Label)을(를) 다시 매물로 돌렸어요."
} })
$ui.DealerReload.Add_Click({ Invoke-Safe { if (-not $script:Base) { throw '먼저 서버에 연결해 주세요.' }; Load-Dealer } })
$ui.DealerSave.Add_Click({ Invoke-Safe {
 if (-not $script:Base) { throw '먼저 서버에 연결해 주세요.' }
 [void]$ui.DealerGoods.CommitEdit([System.Windows.Controls.DataGridEditingUnit]::Row,$true)
 $goods = @($ui.DealerGoods.ItemsSource | Where-Object { $_.Sell } | ForEach-Object {
  @{ item = $_.Id; price = (Read-GachaNumber $_.Price 0 1000000000 "$($_.Name) 가격") }
 })
 $saved = Invoke-Admin POST '/dealer' @{ goods = $goods }
 Show-Dealer $saved
 Show-Status "자동차 가게: 차 $(@($saved.goods).Count)대를 팔도록 저장했어요."
} })
$ui.SettingsRefresh.Add_Click({ Invoke-Safe { Load-Settings } })
$ui.SettingsSave.Add_Click({
 Invoke-Safe {
  if (-not $script:Base) { throw '먼저 서버에 연결해 주세요.' }
  $text = ($ui.AssistantPrice.Text -replace '[,\s]', '')
  if ($text -notmatch '^\d{1,10}$') { throw '고용비에는 숫자만 넣어 주세요.' }
  $saved = Invoke-Admin POST '/settings' @{ assistantPrice = [long]$text }
  $ui.AssistantPrice.Text = "$($saved.assistantPrice)"
  Show-Status "비서봇 고용비를 $(Format-Gold $saved.assistantPrice)로 저장했어요."
 }
})
$ui.ChiefGiftReload.Add_Click({ Invoke-Safe { Load-ChiefGift } })
$ui.ChiefGiftSave.Add_Click({ Invoke-Safe {
 if ($null -eq $script:ChiefGiftRevision) { throw '먼저 서버에 연결하고 선물 설정을 불러오세요.' }
 $line = $ui.ChiefGiftLine.Text.Trim()
 if (-not $line -or -not $ui.ChiefGiftItem.SelectedValue) { throw '첫 대사와 보상 장비를 입력해 주세요.' }
 $saved = Invoke-Admin POST '/chief-gift' @{
  enabled = [bool]$ui.ChiefGiftEnabled.IsChecked; revision = $script:ChiefGiftRevision
  line = $line; item = [string]$ui.ChiefGiftItem.SelectedValue; newCampaign = [bool]$ui.ChiefGiftNewCampaign.IsChecked
 }
 Show-ChiefGift $saved.config
 Show-Status '촌장봇 첫 대화 선물을 저장했어요.'
} })
# 화이트리스트 탭: 켜기/끄기, 왼쪽 회원 목록에서 고른 사람 추가, 명단에서 고른 사람 빼기.
$script:WhiteIds = @()
$script:WhiteSync = $false
function Show-Whitelist($state) {
 $script:WhiteIds = @($state.members | ForEach-Object { $_.id })
 $script:WhiteSync = $true; $ui.WhiteMode.IsChecked = [bool]$state.enabled; $script:WhiteSync = $false
 $ui.WhiteMode.Foreground = $(if ($state.enabled) { '#B5542B' } else { '#2E2A24' })
 $rows = New-Object Collections.ObjectModel.ObservableCollection[object]
 foreach ($m in @($state.members)) {
  if (-not $m) { continue }
  $rows.Add([pscustomobject]@{ Id = $m.id; Online = $(if ($m.online) { '🟢' } else { '' }); Nickname = $(if ($m.nickname) { $m.nickname } else { '(닉네임 없음)' }); Name = $m.name; Email = $m.email })
 }
 $ui.WhiteList.ItemsSource = $rows
 $ui.WhiteCount.Text = "명단 $($rows.Count)명 · $(if ($state.enabled) { '켜짐: 명단과 관리자만 입장' } else { '꺼짐: 누구나 입장' })"
 # 왼쪽 회원 목록의 '명단' 표시도 맞춰요.
 foreach ($row in @($ui.Members.ItemsSource)) { if ($row) { $row.Listed = $(if ($script:WhiteIds -contains $row.Id) { '✔' } else { '' }) } }
 $ui.Members.Items.Refresh()
}
function Load-Whitelist {
 if (-not $script:Base) { throw '먼저 서버에 연결해 주세요.' }
 Show-Whitelist (Invoke-Admin GET '/whitelist')
}
$ui.WhiteRefresh.Add_Click({ Invoke-Safe { Load-Whitelist } })
$ui.WhiteMode.Add_Click({
 if ($script:WhiteSync) { return }
 Invoke-Safe {
  $want = [bool]$ui.WhiteMode.IsChecked
  $count = @($ui.WhiteList.ItemsSource).Count
  $text = $(if ($want) { "화이트리스트 모드를 켤까요?`n명단 $($count)명과 관리자만 광장에 들어올 수 있고, 명단에 없는 사람은 지금 바로 광장에서 나가져요." } else { '화이트리스트 모드를 끌까요? 누구나 다시 들어올 수 있어요.' })
  if ([Windows.MessageBox]::Show($Window, $text, '화이트리스트', 'YesNo', 'Question') -ne 'Yes') { $script:WhiteSync = $true; $ui.WhiteMode.IsChecked = -not $want; $script:WhiteSync = $false; return }
  $state = Invoke-Admin POST '/whitelist' @{ enabled = $want }
  Show-Whitelist $state
  Show-Status $(if ($want) { "화이트리스트 켬$(if ($state.out) { " · $($state.out)명 내보냄" })" } else { '화이트리스트 끔' })
 }
})
$ui.WhiteAdd.Add_Click({
 Invoke-Safe {
  $ids = @($ui.Members.SelectedItems | ForEach-Object { $_.Id })
  if (-not $ids.Count) { throw '왼쪽 회원 목록에서 추가할 사람을 고르세요 (Ctrl/Shift로 여러 명).' }
  $state = Invoke-Admin POST '/whitelist/add' @{ members = $ids }
  Show-Whitelist $state
  Show-Status "화이트리스트에 $($state.changed)명 추가 (이미 있던 사람 제외)"
 }
})
$ui.WhiteRemove.Add_Click({
 Invoke-Safe {
  $ids = @($ui.WhiteList.SelectedItems | ForEach-Object { $_.Id })
  if (-not $ids.Count) { throw '오른쪽 명단에서 뺄 사람을 고르세요.' }
  $note = $(if ($ui.WhiteMode.IsChecked) { "`n모드가 켜져 있어서, 접속 중이면 바로 광장에서 나가져요." } else { '' })
  if ([Windows.MessageBox]::Show($Window, "$($ids.Count)명을 명단에서 뺄까요?$note", '화이트리스트', 'YesNo', 'Question') -ne 'Yes') { return }
  $state = Invoke-Admin POST '/whitelist/remove' @{ members = $ids }
  Show-Whitelist $state
  Show-Status "화이트리스트에서 $($state.changed)명 뺌$(if ($state.out) { " · $($state.out)명 내보냄" })"
 }
})
# While the 배경음악 tab is open, tick the time along and ask again when the song changes.
$musicTimer = New-Object Windows.Threading.DispatcherTimer
$musicTimer.Interval = [TimeSpan]::FromSeconds(1)
$musicTimer.Add_Tick({
 if ($ui.Tabs.SelectedItem -ne $ui.MusicTab -or -not $script:Base) { return }
 $now = $script:MusicNow
 if ($now -and ([double]$now.offset + ((Get-Date) - $now.received).TotalSeconds) -ge [double]$now.seconds) { Invoke-Safe { Load-Music } }
 else { Show-NowPlaying }
})
$musicTimer.Start()
$Window.Add_Closed({ $musicTimer.Stop(); Stop-Tunnel })
$Window.Add_ContentRendered({ Update-Selection; Show-Status '연결 대상을 고르고 [연결]을 누르세요.' })

try { [void]$Window.ShowDialog() } finally { Stop-Tunnel }
