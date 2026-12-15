# 기능별 코드 찾아보기

아래 진입점부터 함수 이름으로 검색하고, 필요한 주변 코드와 호출부를 확인하세요. 표의 경로는 저장소 루트 기준입니다.

| 기능 | 시작 파일과 함수 | 함께 확인할 곳 |
|---|---|---|
| 키보드·모바일 조작 | `src/core/Input.ts`의 `axis`, `actions` | 조작 안내는 `index.html`의 `controls-panel`. 차량 조향은 `server/shared/cars.mjs`의 `driveCar` |
| 이동·충돌·동기화 | `server/shared/world.mjs`의 `moveAcross`, `groundAt` | 클라이언트 통신은 `src/net/Network.ts`의 `PlazaNetwork.update`. 서버는 `server/game/room.mjs`의 `input`, `tick`, `snapshot` |
| 통신·접속 유지 | 서버는 `server/game/socket.mjs`의 `attachPlazaSocket`(WebSocket), 프레임은 `server/game/room.mjs`의 `frame`, `sharedFrame`과 `server/shared/netsync.mjs`의 `encodeFrame`(주변만·바뀐 칸만) | 클라이언트는 `src/net/Network.ts`의 `connect`, `receive`, `checkBuild`(배포 후 자동 새로고침). 끊김 유예는 room의 `linger`(45초). 디버그 화면은 주소에 `?net`(`src/ui/NetStatus.ts`). 부하 시험 `tools/loadtest.mjs`. 시험은 `server/tests/netsync.test.mjs`, `socket.test.mjs` |
| E 상호작용·차량 탑승 | `server/shared/plaza-interactions.mjs`의 `chooseInteraction`, `chooseVehicle` | 서버 처리는 `server/game/room.mjs`의 `interact`. 좌석·경적 규칙은 [VEHICLE_RULES.md](./VEHICLE_RULES.md) |
| 택시·자율주행 | `server/game/taxi.mjs`의 `createTaxis` 안 `call`, `go`, `payNow`, `tick`. 장애물과 우회는 `server/shared/autopilot.mjs`의 `planRoute`, `autoSteer` | 화면은 `src/ui/TaxiMeter.ts`의 `confirm`, `update`. 요금·하차 테스트는 `server/tests/taxi-rides.test.mjs` |
| 전체 지도·목적지 | `src/world/MapView.ts`의 `toggleMap`, `setDrivable`, `previewDestination` | 차량 목적지와 확인창 연결은 `src/main.ts`에서 `map.onDrive` 검색 |
| 맵 편집기·도로 | `src/editor/MapEditor.ts`의 `objectsOf`, `move`, `removeSelected`. 저장 형식은 `server/shared/map-layout.mjs`의 `readLayout` | 기본 도로는 `server/shared/terrain.mjs`의 `plazaRoadsFor`, `editRoadSpec`. 배치 테스트는 `server/tests/map-layout.test.mjs` |
| 부동산·집 주차장 | `server/shared/realty.mjs`의 `listingRealty`, `parkingSpots`. 실외 조작 판정은 `server/shared/plaza-interactions.mjs`의 `canReachOutdoorParking` | 판매 목록은 `src/ui/ShopWindow.ts`의 `showRealty`. 서버는 `server/game/room.mjs`의 `buyHome`, `ownedCar`와 `command.parkCar` 처리 |
| 건물 투명화·렌더링 | `src/world/World.ts`의 `setViewer`에서 집과 도시의 처리 경로 확인. 일반 건물은 `src/world/Ghost.ts`의 `updateGhosts`, `fadeInteriorWalls` | 도시 건물은 `src/world/Buildings.ts`의 `updateCutaway`. 화면 밖 처리와 사전 렌더링은 `src/world/cull.ts`의 `renderCulled`, `warmCells` |
| 가방·장비·스킬 | `src/ui/Inventory.ts`의 `render`, `equipSelected`. 보유 데이터는 `src/weapons/arsenal.ts`의 `Arsenal.load` | 스킬 화면은 `src/ui/SkillBag.ts`. 무기·장비·스킬 규칙은 `server/shared/`의 `weapons.mjs`, `equipment.mjs`, `apparel.mjs`, `skills.mjs` |
| 전투·도구·무적 구역 | `server/game/room.mjs`의 `input`, `tick`에서 공격과 도구 분기 확인. 무적 판정은 `server/shared/havens.mjs`의 `havenAt`, `shielded` | 도구는 `server/game/gadgets.mjs`의 `createGadgets`. 그랩·화살·리펄서는 같은 폴더의 `hooks.mjs`, `arrows.mjs`, `repulsor.mjs` |
| 휴대폰·전화·친구 | `src/ui/Phone.ts`의 `Phone.update`. 서버는 `server/game/phone.mjs`의 `createPhone` | 휴대폰 요청은 `src/net/Network.ts`의 `phoneAction`. 택시 호출·결제는 `room.mjs`에서 별도로 처리 |
| NPC·채팅 | `server/game/room.mjs`의 `say`, `showLine`, `snapshot`. 기본 고정 NPC 위치는 `server/shared/map-layout.mjs`의 `fixedNpcAt` | 관리자 API는 `server/admin.mjs`에서 `/npcs` 검색. 관리자 화면은 `tools/AdminTool.ps1` |
| 모닥불·마시멜로 | `server/shared/marshmallow.mjs`의 `fireNear`, `roastTime`, `roastStage` | 서버가 굽기 시간을 누적하는 곳은 `server/game/room.mjs`에서 `roastTime` 검색 |

광장 전체 검증은 `npm.cmd run test:plaza`로 실행합니다. 관련 테스트만 확인하려면 대상 파일과 이름을 지정하세요.

```powershell
node --import ./server/tests/default-map.mjs --test --test-name-pattern '택시|taxi' server/tests/taxi-rides.test.mjs server/tests/room.test.mjs
```
