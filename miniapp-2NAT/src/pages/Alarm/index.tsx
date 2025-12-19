import React, { useCallback, useState, useEffect } from 'react';
import { router, Text, View, onDpDataChange, usePageEvent, getStorageSync, setStorageSync, navigateTo, queryDps, getDpDataByMesh, removeStorageSync, Button } from '@ray-js/ray';
import Styles from './index.module.less';
import { Image,NavBar } from '@ray-js/smart-ui';
import { Switch } from '@ray-js/components';
import{useDevice,useDpSchema,useActions}from '@ray-js/panel-sdk';
import { getDpsInfos } from '@ray-js/ray';
import { publishDps, getLaunchOptionsSync,registerDeviceListListener } from '@ray-js/ray';
import { base64ToRaw } from '@ray-js/panel-sdk/lib/utils';
import Strings from '@/i18n';
export const Alarm = () => {

  //是否为24小时制:
  const [is24HourMode, setIs24HourMode] = useState(true);


  const [language, setLanguage] = useState('zh');
  //获取当前语言环境：（英文语言环境下仍然存在周期显示会影响按钮布局的问题）
  ty.getLangKey({
    success: function (res) {
      console.log('当前地区语言:', res.langKey);
      setLanguage(res.langKey);
    },
    fail: function (err) {
      console.error('获取语言失败:', err);
    },
  });
  //被渲染的闹钟数量：
  // const clockitems = [1,2];
 const [clockitems, setClockitems] = useState<number[]>([]);
  // 开关状态数组（5个闹钟）
 const [switchStates, setSwitchStates] = useState([false, false, false, false, false]);

// 时间显示（5个闹钟）
const [clocktimeViewStr, setClocktimeViewStr] = useState<string[]>([
  '00:00', '00:00', '00:00', '00:00', '00:00'
]);

const [isCycle, setIsCycle] = useState<boolean>(false); 

// 周期显示（5个闹钟）
const [cycletimeViewStr, setCycletimeViewStr] = useState<string[]>([
  Strings.getLang("ringOnce"),
  Strings.getLang("ringOnce"),
  Strings.getLang("ringOnce"),
  Strings.getLang("ringOnce"),
  Strings.getLang("ringOnce")
]);

// 暂停时间设置（5个闹钟）
const [PauseMin, setPauseMin] = useState<string[]>([
  Strings.getLang("none"),
  Strings.getLang("none"),
  Strings.getLang("none"),
  Strings.getLang("none"),
  Strings.getLang("none")
]);

// 音乐设置（5个闹钟）
const [music, setMusic] = useState<string[]>([
  Strings.getLang("buzzer"),
  Strings.getLang("buzzer"),
  Strings.getLang("buzzer"),
  Strings.getLang("buzzer"),
  Strings.getLang("buzzer")
]);

// 音量设置（5个闹钟）
const [musicSet, setMusicSet] = useState<string[]>([
  'L1', 'L1', 'L1', 'L1', 'L1'
]);

  var Getdata;
  //编码映射表
  function getPauseMinMap(): Record<string, string> {
    return {
      [Strings.getLang('none')]: '00',
      [Strings.getLang('sec30')]: '01',
      [Strings.getLang('min1')]: '02',
      [Strings.getLang('min5')]: '03',
      [Strings.getLang('min10')]: '04',
    };
  }

  const musicMap: Record<string, string> = {
    '蜂鸣器': '00',
    'music1': '01',
    'music2': '02',
    'music3': '03',
    'music4': '04',
    'music5': '05',
  };

  const musicSetMap: Record<string, string> = {
    'L1': '00',
    'L2': '01',
    'L3': '02',
    'L4': '03',
    'L5': '04',
  };

  //初始化方法
  function updateClockItems(n: number) {
    const newItems = Array.from({ length: n }, (_, i) => i + 1);
    setClockitems(newItems);
  }


  const formatClockTime = (clocktime: string): string => {
    const [period, time] = clocktime.split(' ');
    const isPM = period === 'PM';
    let [hour, minute] = time.split(':');

    if (isPM) {
      let pmHour = parseInt(hour, 10) + 12;
      if (pmHour === 24) {
        pmHour = 0;
      }
      hour = pmHour.toString().padStart(2, '0');
    }

    return `${hour}:${minute}`;
  };

  const formatCycleTime = (cycletime: string): string => {
    if (!cycletime) {
      return Strings.getLang("ringOnce");
    }

    const allDays = [Strings.getLang("monday"), Strings.getLang("tuesday"), Strings.getLang("wednesday"), Strings.getLang("thursday"), Strings.getLang("friday"), Strings.getLang("saturday"),Strings.getLang("sunday")];
    const hasAllDays = allDays.every((day) => cycletime.includes(day));

    if (hasAllDays) {
      return Strings.getLang("everyday");
    }

    return cycletime.replace(/,/g, ' ');
  };

  const convertCycleTimeToBits = (cycletime: string): number => {
    if (cycletime === Strings.getLang("everyday")) return 0b01111111;
    if (cycletime === Strings.getLang("ringOnce")) return 0b10000000;

    const daysMapping: Record<string, number> = {
      [Strings.getLang("monday")]:    0b00000001,
      [Strings.getLang("tuesday")]:   0b00000010,
      [Strings.getLang("wednesday")]: 0b00000100,
      [Strings.getLang("thursday")]:  0b00001000,
      [Strings.getLang("friday")]:    0b00010000,
      [Strings.getLang("saturday")]:  0b00100000,
      [Strings.getLang("sunday")]:    0b01000000,
    };

    let bits = 0;
    cycletime.split(' ').forEach(day => {
      if (daysMapping[day]) {
        bits |= daysMapping[day];
      }
    });

    return bits;
  };

  // 将时间转换为十六进制格式，确保拼接后形成四位十六进制数
  const convertClockTimeToHex = (clocktime: string): string => {
    const [hour, minute] = clocktime.split(':').map(num => parseInt(num, 10)); // 转换为数字
    const hexHour = hour.toString(16).padStart(2, '0'); // 转为十六进制并补零
    const hexMinute = minute.toString(16).padStart(2, '0'); // 转为十六进制并补零
    return `${hexHour}${hexMinute}`; // 拼接小时和分钟
  };

  //处理发送到设备的数据
  const formatAlarmData = (
    id: number,
    cycletime: string,
    clocktime: string,
    switchStates: boolean[],
    pauseMin: string,
    music: string,
    musicSet: string
  ) => {
    const cycletimeBits = convertCycleTimeToBits(cycletime); // 周期
    const clocktimeHex = convertClockTimeToHex(clocktime);   // 时间
    const repeatHex = switchStates[id - 1] ? "ff" : "7f";     // 开关状态
    console.log("0-原始开关状态：" + switchStates[id - 1]);
    console.log("0-开关状态：" + repeatHex);
    // 编码映射后的十六进制值
    const pauseMinMap = getPauseMinMap();           // 每次使用时动态生成
    const pauseHex = pauseMinMap[pauseMin] || '00'; // pauseMin 是语言文本，如 "1分钟"
    const musicHex = musicMap[music] || '00';
    const volumeHex = musicSetMap[musicSet] || '00';

    const extraConfig = `${pauseHex}${musicHex}${volumeHex}`; // 三段拼接

    return `${id.toString(16).padStart(2, "0")}${repeatHex}${cycletimeBits
      .toString(16)
      .padStart(2, "0")}${extraConfig}${clocktimeHex}`;
  };



  // 最终拼接后的闹钟字符串
  var finalAlarmString = "";

  const logAlarmTimes = (
    switchStates: boolean[],
    PauseMinArr: string[],
    musicArr: string[],
    musicSetArr: string[]
  ) => {
    console.log("0-当前闹钟数据：");

    const formattedAlarms = clocktimeViewStr.map((time, index) =>
      formatAlarmData(
        index + 1,
        cycletimeViewStr[index],
        time,
        switchStates,
        PauseMinArr[index],
        musicArr[index],
        musicSetArr[index]
      )
    );

    console.log("0-存储周期", cycletimeViewStr);
    finalAlarmString = formattedAlarms.join(""); // 拼接所有闹钟数据

    console.log(`0-最终拼接后的闹钟字符串: ${finalAlarmString}`);
  };


  //发送闹钟数据到设备
  const { publishDps } = ty.device;

  // 定义要下发的数据点，例如控制设备开关
  const deviceId = useDevice(device => device.devInfo.devId);

  // 监听 `clocktimeViewStr` 和 `cycletimeViewStr` 变化
  useEffect(() => {
    logAlarmTimes(switchStates, PauseMin, music, musicSet);
  }, [clocktimeViewStr, cycletimeViewStr, switchStates]);

  // 跳转设置界面
  const goToNewSettingsPage = (id) => {
    console.log("跳转");
    setStorageSync({
      key: 'clockid',
      data: id
    });
    navigateTo({
      url: `/pages/AlarmSettings/index?id=${id}`,
    });
  };

  function base64ToHex(base64) {
    return base64ToRaw(base64);
  }
  const parseFinalAlarmString = (
    finalAlarmString: string,
    setClocktimeViewStr: React.Dispatch<React.SetStateAction<string[]>>,
    setCycletimeViewStr: React.Dispatch<React.SetStateAction<string[]>>,
    setSwitchStates: React.Dispatch<React.SetStateAction<boolean[]>>
  ) => {
    const daysMapping = [Strings.getLang("monday"), Strings.getLang("tuesday"), Strings.getLang("wednesday"), Strings.getLang("thursday"), Strings.getLang("friday"), Strings.getLang("saturday"),Strings.getLang("sunday")];
    console.log("输入的字符串:", finalAlarmString);

    const groupLength = 16; // 每组16位
    const alarmGroups: string[] = [];
    for (let i = 0; i < finalAlarmString.length; i += groupLength) {
      alarmGroups.push(finalAlarmString.substring(i, i + groupLength));
    }
    console.log("分割后的16字符组:", alarmGroups);

    const newClocktimeViewStr: string[] = ['00:00', '00:00'];
    const newCycletimeViewStr: string[] = [Strings.getLang("ringOnce"), Strings.getLang("ringOnce")];
    const newSwitchStates: boolean[] = [false, false];

    const parsedList: {
      id: number;
      isSwitchOn: boolean;
      cycleStr: string;
      interval: number;
      music: number;
      volume: number;
      time: string;
    }[] = [];

    alarmGroups.forEach((group) => {
      if (group.length !== groupLength) return;
      console.log(`原始字段 : ${group}`);
      const id = parseInt(group.substring(0, 2), 16);
      const switchHex = group.substring(2, 4);
      const cycleHex = group.substring(4, 6);
      const intervalHex = group.substring(6, 8); // 新增字段
      const musicHex = group.substring(8, 10);
      const volumeHex = group.substring(10, 12);
      const hourHex = group.substring(12, 14);
      const minuteHex = group.substring(14, 16);
      
      const isSwitchOn = switchHex.toLowerCase() === "ff";
      const cycle = parseInt(cycleHex, 16);
      const interval = parseInt(intervalHex, 16);
      const music = parseInt(musicHex, 16);
      const volume = parseInt(volumeHex, 16);
      const hour = parseInt(hourHex, 16).toString().padStart(2, "0");
      const minute = parseInt(minuteHex, 16).toString().padStart(2, "0");
      let cycleStr = "";
      if (cycle === 0b01111111) {
        cycleStr = Strings.getLang("everyday");
      } else if (cycle === 0b10000000 || cycle === 0) {
        cycleStr = Strings.getLang("ringOnce");
      } else {
        const selectedDays = daysMapping.filter((_, i) => (cycle & (1 << i)) !== 0);
        cycleStr = selectedDays.join(" ") || Strings.getLang("ringOnce");
      }

      console.log(`\n0-解析第 ${id} 组:`);
      console.log(`  0-ID: ${id}`);
      console.log(`  0-开关状态: ${isSwitchOn ? "开启" : "关闭"}`);
      console.log(`  0-周期: ${cycleStr}`);
      console.log(`  0-时间间隔: ${interval}`);
      console.log(`  0-音乐编号: ${music}`);
      console.log(`  0-音量等级: ${volume}`);
      console.log(`  0-时间: ${hour}:${minute}`);

      if (id >= 1 && id <= 2) {
        newClocktimeViewStr[id - 1] = `${hour}:${minute}`;
        newCycletimeViewStr[id - 1] = cycleStr;
        newSwitchStates[id - 1] = isSwitchOn;

        parsedList.push({
          id,
          isSwitchOn,
          cycleStr,
          interval,
          music,
          volume,
          time: `${hour}:${minute}`
        });
      }
    });

    setClocktimeViewStr(newClocktimeViewStr);
    setCycletimeViewStr(newCycletimeViewStr);
    setSwitchStates(newSwitchStates);
  };





  // 定义一个状态来判断是否是页面的首次加载
  const [hasLoaded, setHasLoaded] = useState(false);
  // 监听返回事件，手动更新数据
  usePageEvent('onShow', () => {
    if (hasLoaded) {
      console.log(2)
      console.log('返回页面后更新数据');
      try {
        const id = getStorageSync({ key: 'clockid' });
        const data1 = getStorageSync({ key: 'clocktime_' + id });
        const data2 = getStorageSync({ key: 'cycletime_' + id });
        const data3 = getStorageSync({ key: 'PauseMin_' + id });
        const data4 = getStorageSync({ key: 'music_' + id });
        const data5 = getStorageSync({ key: 'musicSet_' + id });
        
        console.log("获取到的id：" + id + "，闹钟时间：" + data1 + "，周期时间：" + data2+"，暂停时间：" + data3 + "，音乐编号：" + data4 + "，音乐设置：" + data5);
        const clocktime = data1 || 'AM 12:00'; // 如果没有数据，使用默认时间
        const cycletime = data2 || Strings.getLang("ringOnce"); // 如果没有数据，使用默认周期
        const PauseMin = data3 || Strings.getLang("none"); // 如果没有数据，使用默认暂停时间
        const music = data4 || "蜂鸣器"; // 如果没有数据，使用默认音乐编号
        const musicSet = data5 || "L1"; // 如果没有数据，使用默认音乐设置
        // 更新闹钟时间和周期
        setClocktimeViewStr((prevState) => {
          const newState = [...prevState];
          if (id && id >= 1 && id <= 2) {
            newState[id - 1] = formatClockTime(clocktime.toString());
          }
          return newState;
        });

        setCycletimeViewStr((prevState) => {
          const newState = [...prevState];
          if (id && id >= 1 && id <= 2) {
            newState[id - 1] = formatCycleTime(cycletime.toString());
          }
          return newState;
        });

        // 根据 switchStates 状态更新 Switch 组件
        setSwitchStates((prevSwitchStates) => {
          console.log("当前开关状态：", prevSwitchStates);
          const newSwitchStates = [...prevSwitchStates];
          if (id && id >= 1 && id <= 2) {
            if (newSwitchStates[id - 1]) {
              console.log(`调用 toggle${id}Switch 方法`);
              id === 1 ? toggleFirstSwitch() : toggleSecondSwitch();
            }
          }
          return newSwitchStates;
        });
        // 更新暂停时间
        setPauseMin((prevState) => {
          const newState = [...prevState];
          if (id && id >= 1 && id <= 2) {
            newState[id - 1] = PauseMin.toString(); // 可加上格式化函数
          }
          return newState;
        });

        // 更新音乐编号
        setMusic((prevState) => {
          const newState = [...prevState];
          if (id && id >= 1 && id <= 2) {
            newState[id - 1] = music.toString();
          }
          return newState;
        });

        // 更新音乐设置
        setMusicSet((prevState) => {
          const newState = [...prevState];
          if (id && id >= 1 && id <= 2) {
            newState[id - 1] = musicSet.toString();
          }
          return newState;
        });
        console.log("更新后的闹钟时间：" + clocktimeViewStr + "，周期时间：" + cycletimeViewStr + "，暂停时间：" + PauseMin + "，音乐编号：" + music + "，音乐设置：" + musicSet);
      } catch (err) {
        console.error('设置信息失败：', err);
      }
    } else {
      console.log(1);
      setHasLoaded(true);
      
      // 接收来自设备的数据
      getDpsInfos({
        devId: deviceId,
        gwId: deviceId,
      })
        .then(res => {
          const alarm = setAlarm(base64ToRaw(res.find(item => item.dpId == 131)?.value || ''));
          console.log("闹钟数据：", alarm);
          updateClockItems(alarm?.alarmCount || 0); // 更新闹钟数量
          setIsCycle(alarm?.cycle || false); // 设置周期状态
          // console.log(JSON.stringify(res));
          Getdata = base64ToHex(res.find(item => item.dpId == 127).value);
          console.log("0-获取到的数据：" + Getdata);
          parseFinalAlarmString(
            Getdata,
            setClocktimeViewStr,
            setCycletimeViewStr,
            setSwitchStates
          );
        })
        .catch(error => {
          console.log("获取失败：" + error);
        });
    }
  });

  //闹钟页面初始化方法：
  function setAlarm(encoded: string): {
    alarmCount: number;
    cycle: boolean;
    musicCount: boolean;
    volumeLevel: boolean;
    dpId: number;
  } | null {
    const index = encoded.toLowerCase().indexOf("7f");
    if (index === -1 || encoded.length < index + 12) return null;

    const data = encoded.substring(index + 2, index + 12); // 5字节 = 10字符

    const alarmCount = parseInt(data.substring(0, 2), 16);
    const cycle = parseInt(data.substring(2, 4), 16) !== 0;
    const musicCount = parseInt(data.substring(4, 6), 16) !== 0;
    const volumeLevel = parseInt(data.substring(6, 8), 16) !== 0;
    const dpId = parseInt(data.substring(8, 10), 16);

    return {
      alarmCount,
      cycle,
      musicCount,
      volumeLevel,
      dpId
    };
  }


  //返回
  const onClickLeft = React.useCallback(event => {
    router.back();
  }, []);
  //处理开关变化的状态：
  
  const handleSwitchChange = (index: number) => (e: any) => {
    const newStates = [...switchStates];
    newStates[index] = e.detail.value;
    console.log(`开关 ${index + 1} 状态变化: `, newStates);
    setSwitchStates(newStates);
  };
  //对三个开关的状态进行设置
  const toggleFirstSwitch = () => {
    const newStates = [...switchStates];
    newStates[0] = !newStates[0];
    
    setSwitchStates(newStates);
  };

  const toggleSecondSwitch = () => {
    const newStates = [...switchStates];
    newStates[1] = !newStates[1];
    setSwitchStates(newStates);
  };
  //页面销毁，下发数据到设备
  usePageEvent('onUnload', () => {
    console.log(3)
    // 同步数据到设备
    console.log("发送的数据: "+finalAlarmString);
    publishDps({
      deviceId,
      dps: { 127: finalAlarmString },
      mode: 1,
      pipelines: [0, 1, 2, 3, 4, 5, 6],
      options: {},
      success: (res) => {
        console.log('成功发送到设备：', res);
      },
      fail: (error) => {
        console.log('发送到设备失败：', error);
      }
    });
    //清除缓存数据：
    removeStorageSync({ key: 'cycletime' });
    removeStorageSync({ key: 'clocktime' });
    removeStorageSync({ key: 'clockid' });
    removeStorageSync({ key: 'PauseMin' });
    removeStorageSync({ key: 'music' });
    removeStorageSync({ key: 'musicSet' });
  })

  // 24小时制转12小时制（时间在前，AM/PM在后）
  const format24to12WithAMPM = (time24: string): [string, string] => {
    if (!time24 || !time24.includes(':')) return [time24, '']; // 容错处理
    
    const [hoursStr, minutes] = time24.split(':');
    const hours = parseInt(hoursStr, 10);
    
    if (isNaN(hours)) return [time24, '']; // 无效时间格式
    
    const period = hours >= 12 ? 'PM' : 'AM';
    const hours12 = hours % 12 || 12; // 0点转为12
    
    return [
      `${hours12.toString().padStart(2, '0')}:${minutes}`, // 时间部分
      period // AM/PM部分
    ];
  };
  
  
  return (
    <>
      <NavBar title={Strings.getLang("clock")} leftArrow onClickLeft={onClickLeft} />
      {clockitems.map((id) => (
        <View key={id} className={Styles.alarm} >
          <view className={Styles.leftView}>
            <Image width="96rpx" height="96rpx" src={require('@/pages/assets/naozhongimage1.png')} />
            <view className={Styles.leftViewtextview} onClick={() => goToNewSettingsPage(id)}>
              <Text className={Styles.leftViewtextview1}>
                {is24HourMode ? (
                  // 24小时制直接显示
                  clocktimeViewStr[id - 1]
                ) : (
                  // 12小时制显示转换后的格式
                  <>
                    {format24to12WithAMPM(clocktimeViewStr[id - 1])[0]}
                    <Text style={{ fontSize: '12px', marginLeft: '4px' }}>
                      {format24to12WithAMPM(clocktimeViewStr[id - 1])[1]}
                    </Text>
                  </>
                )}
              </Text>
              {/* 周期设置 */}
              {isCycle ? (
                <Text
                  className={
                    language === 'en'
                      ? Styles.leftViewtextview2Wrap
                      : Styles.leftViewtextview2
                  }
                >
                  {cycletimeViewStr[id - 1]}
                </Text>
              ) : (
                <Text className={Styles.leftViewtextview2}>
                  {Strings.getLang("ringOnce")}
                </Text>
              )}

            </view>
          </view>
          <view className={Styles.rightView}>
            {/* <Switch
              // checked={true} // 你可以根据实际逻辑设置checked的值
              onChange={handleChange}
              checked={isChecked}
            /> */}
            <Switch
              checked={switchStates[id - 1]}
              onChange={handleSwitchChange(id - 1)}
            />
          </view>
        </View>
      ))}
      {/* <button onClick={()=>console.log(finalAlarmString)}>打印测试</button> */}
    </>
  );
};

export default Alarm;
