
import React, { useEffect } from 'react';
import { navigateBack, Text, View,navigateTo,switchTab,reLaunch,usePageEvent, setStorageSync, getDpsInfos, getStorageSync } from '@ray-js/ray';
import { Button, Label, PickerView, PickerViewColumn } from '@ray-js/components'
import Charts from '@ray-js/stat-charts';
import styles from './index.module.less';
import { NavBar, Tabbar, TabbarItem, Image,DialogInstance, Checkbox, CheckboxGroup } from '@ray-js/smart-ui';
import { Switch,Picker } from '@ray-js/ray'
import { useState } from 'react';
import { useDevice } from '@ray-js/panel-sdk';
import { base64ToRaw } from '@ray-js/panel-sdk/lib/utils';
import Strings from '@/i18n';
//自定义组件


export function Home() {
  // var apm = "am"
  // var hour = "07"
  // var min = "30"

  const deviceId = useDevice(device => device.devInfo.devId);

  //是否为24
  const [is24HourMode, setIs24HourMode] = useState(true); // 默认为24小时制

  // 切换12/24小时时间显示模式
  const toggleTimeMode = () => {
    setIs24HourMode(!is24HourMode);
  };
  // 生成24小时制小时选项（00-23）
  const hour24Options = Array.from({ length: 24 }, (_, i) => i.toString().padStart(2, '0'));

  //闹钟可支持的选项：
  const [alarms, setAlarms] = useState<{
    alarmCount: number;
    cycle: boolean;
    musicCount: boolean;
    volumeLevel: boolean;
    dpId: number;
  } | null>(null)

  //闹钟时间预设值：
  const [selectedValues, setSelectedValues] = useState([0, 0, 0]); // apmIndex, hourIndex, minIndex

  //是否支持星期和其他选项
  const [showCycle, setShowCycle] = useState(true);
  const [showClockPause, setShowClockPause] = useState(true);
  const [showMusic1, setShowMusic1] = useState(true);
  const [showMusic2, setShowMusic2] = useState(true);

  const [showOutPicker, setShowOutPicker] = useState(false); // 是否显示 PickerView

  //如果支持，那具体支持哪些选项？
  const [cycle, setCycle] = useState("");
  const [clockPause, setClockPause] = useState("");
  const [music1, setMusic1] = useState("");
  const [music2, setMusic2] = useState("");

  

  const [clockPauseMin, setClockPauseMin] = useState(Strings.getLang("none")); // 默认值为 "无"
  const [music, setMusic] = useState('music1');
  const [musicSet, setMusicSet] = useState('L1');

  // Picker 对应的可选项数组
  const [clockPauseOptions, setClockPauseOptions] = useState([
    Strings.getLang("none"),
    Strings.getLang("sec30"),
    Strings.getLang("min1"),
    Strings.getLang("min5"),
    Strings.getLang("min10"),
  ]);
  const [musicOptions, setMusicOptions] = useState(["蜂鸣器",'music1', 'music2', 'music3', 'music4', 'music5']);
  const [musicSetOptions, setMusicSetOptions] = useState(['L1', 'L2', 'L3', 'L4', 'L5']);

const fullMusicOptions = ["蜂鸣器",'music1', 'music2', 'music3', 'music4', 'music5'];
const fullMusicSetOptions = ['L1', 'L2', 'L3', 'L4', 'L5'];

// 获取页面传递的ID参数
const [id, setId] = useState<number | null>(null);
usePageEvent('onLoad', (options) => {
  if (options.id) {
    setId(Number(options.id));
    console.log('接收到的ID为:', options.id);
  }
});
usePageEvent('onShow', () => {
  try {
    getDpsInfos({
      devId: deviceId,
      gwId: deviceId,
    })
      .then(res => {
        const raw = base64ToRaw(res.find(item => item.dpId == 131)?.value || '');
        const alarm = setAlarm(raw); // alarm 是对象
        const slice1 = raw.slice(4, 6);
        const slice2 = raw.slice(6, 8);
        const slice3 = raw.slice(8, 10);

        console.log("slice1 (4-6):", slice1);
        console.log("slice2 (6-8):", slice2);
        console.log("slice3 (8-10):", slice3);
        
        setMusic1(slice2);
        setMusic2(slice3);
        console.log("闹钟设置数据：", alarm);
        setAlarms(alarm);
        const alarmData = base64ToRaw(res.find(item => item.dpId === 127)?.value || '');
        console.log("闹钟原始数据：", alarmData);
        // 将原始数据字符串按每16位切割为数组
        const alarmArray = [];
        for (let i = 0; i < alarmData.length; i += 16) {
          alarmArray.push(alarmData.slice(i, i + 16));
        }
        console.log("闹钟原始数据数组：", alarmArray);
        //预设数据(尝试读取缓存，若缓存为空则从设备读取)：
        console.log("00-2")
        try {
          const clockRaw = getStorageSync({ key: 'clocktime_' + id });
          const cycleRaw = getStorageSync({ key: 'cycletime_' + id });
          const a1 = clockRaw ? clockRaw.toString() : null;
          const a10 = clockRaw ? formatClockTime(clockRaw.toString()) : '12:00';
          
          const a2 = cycleRaw ? cycleRaw.toString() : null;
          const a20 = cycleRaw ? convertCycleTimeToBits(cycleRaw.toString()) : '只响一次';

          if (alarmArray && alarmArray.length >= id) {
            const a3 = alarmArray[id - 1].substring(12, 16);
            const a4 = alarmArray[id - 1].substring(4, 6);
            
            console.log("a3:", a3, "a4:", a4);
            console.log(
              "0--闹钟时间预设数据：",
              "闹钟缓存：", a1,
              "周期缓存：", a2,
              "格式化闹钟缓存：", a10,
              "格式化周期缓存：", a20,
              "闹钟设备数据：", a3,
              "周期设备数据：", a4
            );
            console.log("0--最终闹钟显示时间：", a1 ? a10 : a3);
            console.log("0--存在判断：",a1==null)
            console.log("0--最终周期显示数据：", a2 ? a20 : a4);

            setTimeByHex(a1 ? a10 : a3) //闹钟时间初始化
            applyHexToSwitches(a2 ? a20 : a4); // 周期列表初始化
          } else {
            console.error("alarmArray 越界或无效：", alarmArray, "id:", id);
          }

        } catch (e) {
          console.error("初始化闹钟数据出错：", e);
        }

        // 取 hex 位置：第5字节和第6字节
        console.log("0-0-解析后的闹钟选项:", JSON.stringify(decodeAlarmExtras(alarmData), null, 2));
        const optionsdata = decodeAlarmExtras(alarmData)
        console.log("被赋值闹钟的id：", id);
        console.log("闹钟选项数据：", optionsdata[id-1].pauseMin, optionsdata[id-1].music, optionsdata[id-1].volume);
        
        const data3 = getStorageSync({ key: 'PauseMin_' + id }) ?? null;
        const data4 = getStorageSync({ key: 'music_' + id }) ?? null;
        const data5 = getStorageSync({ key: 'musicSet_' + id }) ?? null;

        console.log("0-0-其他闹钟选项缓存数据：", data3, data4, data5);
        console.log("0-0-判断：",(data3 !== undefined && data4 !== undefined && data5 !== undefined));
        // 判断缓存数据是否都存在（非 null/undefined/空字符串）
        if (data3 && data4 && data5) {
          const pauseMinCode = getPauseMinCode(data3.toString());
          const musicCode = getMusicCode(data4.toString());
          const musicSetCode = getMusicSetCode(data5.toString());

          console.log("0-0-使用缓存初始化数据：", pauseMinCode, musicCode, musicSetCode);

          initPickerValues({
            pauseMin: pauseMinCode,
            music: musicCode,
            musicSet: musicSetCode,
          });
        } else {
          console.log("0-0-使用默认值初始化");

          initPickerValues({
            pauseMin: optionsdata[id - 1].pauseMin,
            music: optionsdata[id - 1].music,
            musicSet: optionsdata[id - 1].volume,
          });
        }

      })
      .catch(error => {
        console.log("获取失败：" + error);
      });
  } catch (error) {
    console.log("执行时发生异常：" + error);
  }
});
//其他选项初始化方法：
useEffect(() => {
  if (
    !alarms ||
    typeof alarms.cycle !== 'boolean' ||
    typeof alarms.musicCount !== 'boolean' ||
    typeof alarms.volumeLevel !== 'boolean'
  ) return;

  console.log("🔁 alarms 状态变化，开始处理显示控制");

  if (!alarms.cycle && !alarms.musicCount && !alarms.volumeLevel) {
    console.log("🔔 闹钟当前状态：全部关闭");
    setShowCycle(false);
    setShowMusic1(false);
    setShowMusic2(false);
    setShowOutPicker(true);
  } else {
    console.log("🔔 闹钟当前状态：", alarms);

    setShowCycle(alarms.cycle);
    setShowMusic1(alarms.musicCount);
    setShowMusic2(alarms.volumeLevel);
    setShowOutPicker(false);
  }
}, [alarms]);
// 监听 music1 和 music2 的变化，更新对应的选项
useEffect(() => {
  console.log("🎵 music1:", music1, "music2:", music2);

  const musicIndex = parseInt(music1, 10);
  const volumeIndex = parseInt(music2, 10);

  if (!isNaN(musicIndex) && musicIndex >= 1 && musicIndex <= fullMusicOptions.length) {
    const sliced = fullMusicOptions.slice(0, musicIndex);
    console.log("✅ 设置 musicOptions:", sliced);
    setMusicOptions(sliced);
  } else {
    setMusicOptions([]);
  }

  if (!isNaN(volumeIndex) && volumeIndex >= 1 && volumeIndex <= fullMusicSetOptions.length) {
    const sliced = fullMusicSetOptions.slice(0, volumeIndex);
    console.log("✅ 设置 musicSetOptions:", sliced);
    setMusicSetOptions(sliced);
  } else {
    setMusicSetOptions([]);
  }
}, [music1, music2]);

useEffect(() => {
  console.log("🎯 musicOptions 更新完成：", musicOptions);
  console.log("🎯 musicSetOptions 更新完成：", musicSetOptions);
  
  // 你可以在这里执行依赖这两个数组的后续逻辑
}, [musicOptions, musicSetOptions]);
//解析方法：
const decodeAlarmExtras = (encoded: string): { pauseMin: string, music: string, volume: string }[] => {
  const pauseMinMap = [
    Strings.getLang('none'),
    Strings.getLang('sec30'),
    Strings.getLang('min1'),
    Strings.getLang('min5'),
    Strings.getLang('min10'),
  ];
  const musicMap = ['蜂鸣器', 'music1', 'music2', 'music3', 'music4', 'music5'];
  const musicSetMap = ['L1', 'L2', 'L3', 'L4', 'L5'];

  const result = [];

  for (let i = 0; i < encoded.length; i += 16) {
    const item = encoded.slice(i, i + 16);
    if (item.length < 16) continue;

    console.log(`\n0- 第 ${i / 16 + 1} 段原始编码: ${item}`);
    //返回的数值：
    const pauseHex = item.slice(6, 8);
    const musicHex = item.slice(8, 10);
    const volumeHex = item.slice(10, 12);

    const pauseIndex = parseInt(pauseHex, 16);
    const musicIndex = parseInt(musicHex, 16);
    const volumeIndex = parseInt(volumeHex, 16);

    console.log(`  0- 时间间隔 hex: ${pauseHex} => index: ${pauseIndex} => ${pauseMinMap[pauseIndex] || '未知'}`);
    console.log(`  0- 音乐 hex: ${musicHex} => index: ${musicIndex} => ${musicMap[musicIndex] || '未知'}`);
    console.log(`  0- 音量 hex: ${volumeHex} => index: ${volumeIndex} => ${musicSetMap[volumeIndex] || '未知'}`);

    result.push({
      pauseMin: pauseHex,
      music: musicHex,
      volume: volumeHex,
    });
  }

  return result;
};



  
  //闹钟设置页面初始化方法：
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
  function getOptionsByHex(hexStr, baseArray) {
  const count = parseInt(hexStr, 16);
  if (count === 0) return []; // 不支持
  return baseArray.slice(0, count);
}
  // 初始化时间状态
  const [apm, setApm] = useState<'AM' | 'PM'>('AM'); // 上午或下午
  const [hour, setHour] = useState('12'); // 小时
  const [min, setMin] = useState('00'); // 分钟
  const [clocktime, setClocktime] = useState<string>(''); // 存储选择的时间
  const [cycletime, setCycletime] = useState<string[]>([]); // 存储选择的周期

  // 生成上午/下午选项
  const apmOptions = ['AM', 'PM'];

  // 生成小时选项（1-12）
  const hourOptions = Array.from({ length: 12 }, (_, i) => (i + 1).toString().padStart(2, '0'));

  // 生成分钟选项（00-59）
  const minOptions = Array.from({ length: 60 }, (_, i) => i.toString().padStart(2, '0'));

  // 处理时间选择（分12小时与24小时情况）
  const handleTimeChange = (e: any) => {
    if (is24HourMode) {
      // 24小时制处理逻辑
      const [hourIndex, minIndex] = e.detail.value;
      const selectedHour24 = hour24Options[hourIndex];
      const selectedMin = minOptions[minIndex];
      
      // 转换为12小时制和AM/PM
      const hour24 = parseInt(selectedHour24, 10);
      let hour12 = hour24 % 12 || 12; // 0点转为12
      const selectedApm = hour24 >= 12 ? 'PM' : 'AM';
      
      // 更新状态
      setApm(selectedApm);
      setHour(hour12.toString().padStart(2, '0'));
      setMin(selectedMin);
      
      // 存储并打印
      saveAndPrintSelection(selectedApm, hour12.toString().padStart(2, '0'), selectedMin);
    } else {
      // 原有12小时制逻辑保持不变
      const [apmIndex, hourIndex, minIndex] = e.detail.value;
      const selectedApm = apmOptions[apmIndex];
      const selectedHour = hourOptions[hourIndex];
      const selectedMin = minOptions[minIndex];
      
      setApm(selectedApm as 'AM' | 'PM');
      setHour(selectedHour);
      setMin(selectedMin);
      saveAndPrintSelection(selectedApm, selectedHour, selectedMin);
    }
  };

  // 存储并打印最终选择
  const saveAndPrintSelection = (apm: string, hour: string, min: string) => {
    // 保持原有存储格式："AM/PM HH:mm"
    const selectedTime = `${apm} ${hour}:${min}`;
    setClocktime(selectedTime);
    console.log('存储的时间:', selectedTime);
  };

  // 定义星期几的数组
  const daysOfWeek = [Strings.getLang("monday"), Strings.getLang("tuesday"),Strings.getLang("wednesday"),Strings.getLang("thursday"), Strings.getLang("friday"), Strings.getLang("saturday"), Strings.getLang("sunday")];

  // 初始化状态，存储每个复选框的选择情况
  const [checkedStates, setCheckedStates] = useState<boolean[]>(new Array(daysOfWeek.length).fill(false));

  // 处理复选框状态变化的函数
  const handleSwitchChange = (index: number) => {
    const newCheckedStates = [...checkedStates];
    newCheckedStates[index] = !newCheckedStates[index];
    setCheckedStates(newCheckedStates);

    // 更新 cycletime 状态
    const selectedDays = daysOfWeek.filter((day, index) => newCheckedStates[index]);
    setCycletime(selectedDays);
  };

    
  //封装数据，并回传
  const ClockSetting = () => {
    console.log("回传数据："+clocktime + " " + cycletime.join(', ')); // 打印 clocktime 和 cycletime
    setStorageSync({
      key: 'clocktime_' + id,
      data: clocktime
    });
    setStorageSync({
      key: 'cycletime_' + id,
      data: cycletime.join(', ')
    });
    setStorageSync({
      key: 'PauseMin_' + id,
      data: clockPauseMin
    });
    setStorageSync({
      key: 'music_' + id,
      data: music
    });
    setStorageSync({
      key: 'musicSet_' + id,
      data: musicSet
    });
    console.log("存储的时间:", clocktime, "存储的周期:", cycletime.join(', '), "存储的选项:", clockPauseMin, music, musicSet);
    navigateBack();
  };

  console.log("判断长度："+(musicOptions.length))
  console.log("判断值："+(musicOptions))
  
  // 监听变化
  useEffect(() => {
    console.log('闹钟暂停:', clockPauseMin);
    console.log('音乐:', music);
    console.log('音量:', musicSet);
  }, [clockPauseMin, music, musicSet]); // 只要有一个变化就会触发

  //时间预设方法：
  // 传入 4 位 hex 字符串，例如 "1432"
  const setTimeByHex = (hexStr: string) => {
    if (!/^[0-9a-fA-F]{4}$/.test(hexStr)) {
      console.warn('输入不合法，必须是4位十六进制字符串');
      return;
    }

    const hourHex = hexStr.slice(0, 2);
    const minHex = hexStr.slice(2, 4);

    let hour24 = parseInt(hourHex, 16); // 24小时制小时
    const minute = parseInt(minHex, 16);

    if (hour24 > 23 || minute > 59) {
      console.warn('解析后的小时或分钟超出范围');
      return;
    }

    let apmStr: 'AM' | 'PM' = 'AM';
    let hour12 = hour24;

    if (hour24 === 0) {
      hour12 = 12;
      apmStr = 'AM';
    } else if (hour24 === 12) {
      hour12 = 12;
      apmStr = 'PM';
    } else if (hour24 > 12) {
      hour12 = hour24 - 12;
      apmStr = 'PM';
    } else {
      apmStr = 'AM';
    }

    // 格式化为两位字符串
    const hourStr = String(hour12).padStart(2, '0');
    const minStr = String(minute).padStart(2, '0');

    // 获取对应索引
    const apmIndex = apmOptions.indexOf(apmStr);
    const hourIndex = hourOptions.indexOf(hourStr);
    const minIndex = minOptions.indexOf(minStr);

    if (apmIndex === -1 || hourIndex === -1 || minIndex === -1) {
      console.warn('无法匹配到选项中的值');
      return;
    }

    setSelectedValues([apmIndex, hourIndex, minIndex]);
    setApm(apmStr);
    setHour(hourStr);
    setMin(minStr);

    // 如需保存
    saveAndPrintSelection(apmStr, hourStr, minStr);

    // 在最后添加24小时制选择器位置更新
    if (is24HourMode) {
      setSelectedValues([
        hour24, // 直接使用24小时制数值作为索引
        minute
      ]);
    } else {
      setSelectedValues([apmIndex, hourIndex, minIndex]);
    }
  };



  const applyHexToSwitches = (hex: string) => {
    let binary = parseInt(hex, 16).toString(2).padStart(7, '0');
    // 反转字符串
    binary = binary.split('').reverse().join('');
    const newStates = binary.split('').map(bit => bit === '1');
    setCheckedStates(newStates);

    // 👇 同步更新 cycletime
    const selectedDays = daysOfWeek.filter((day, index) => newStates[index]);
    setCycletime(selectedDays);
  };

  //其他选项预设方法：
  const initPickerValues = (params: {
    pauseMin?: string;  // 如 "00"
    music?: string;     // 如 "01"
    musicSet?: string;  // 如 "02"
  }) => {
    const getValueByIndexString = (code: string, options: string[]): string | null => {
      const index = parseInt(code, 10);
      if (!isNaN(index) && index >= 0 && index < options.length) {
        return options[index];
      }
      return null;
    };

    const pauseVal = getValueByIndexString(params.pauseMin || '', clockPauseOptions);
    if (pauseVal !== null) setClockPauseMin(pauseVal);

    const musicVal = getValueByIndexString(params.music || '', musicOptions);
    if (musicVal !== null) setMusic(musicVal);

    const musicSetVal = getValueByIndexString(params.musicSet || '', musicSetOptions);
    if (musicSetVal !== null) setMusicSet(musicSetVal);
  };

  //  时间编码方法:
  const formatClockTime = (clocktime: string): string => {
    const [period, time] = clocktime.split(' ');
    const isPM = period === 'PM';
    let [hour, minute] = time.split(':').map(str => parseInt(str, 10));

    // 转换为 24 小时制
    if (isPM && hour < 12) {
      hour += 12;
    }
    if (!isPM && hour === 12) {
      hour = 0;
    }

    // 转为十六进制，确保是两位数
    const hourHex = hour.toString(16).padStart(2, '0').toUpperCase();
    const minuteHex = minute.toString(16).padStart(2, '0').toUpperCase();

    return `${hourHex}${minuteHex}`; // 返回格式如 "0C00"
  };
  //周期编码方法：
  const convertCycleTimeToBits = (cycletime: string): string => {
    // 多语言判断
    if (cycletime === Strings.getLang('everyday')) return '7F'; // 0111 1111
    if (cycletime === Strings.getLang('ringOnce')) return '80'; // 1000 0000

    const daysMapping: Record<string, number> = {
      [Strings.getLang('monday')]:    0b00000001,
      [Strings.getLang('tuesday')]:   0b00000010,
      [Strings.getLang('wednesday')]: 0b00000100,
      [Strings.getLang('thursday')]:  0b00001000,
      [Strings.getLang('friday')]:    0b00010000,
      [Strings.getLang('saturday')]:  0b00100000,
      [Strings.getLang('sunday')]:    0b01000000,
    };

    let bits = 0;

    cycletime.split(',').map(day => day.trim()).forEach(day => {
      if (daysMapping[day]) {
        bits |= daysMapping[day];
      }
    });

    return bits.toString(16).toUpperCase().padStart(2, '0');
  };

  //其他选项编码方法：
  // 暂停时间映射（多语言支持）
  function getPauseMinCode(value: string): string {
    const map: Record<string, string> = {
      [Strings.getLang('none')]: '00',
      [Strings.getLang('sec30')]: '01',
      [Strings.getLang('min1')]: '02',
      [Strings.getLang('min5')]: '03',
      [Strings.getLang('min10')]: '04',
    };
    return map[value] ?? '00';
  }

  // 音乐名称映射（固定）
  function getMusicCode(value: string): string {
    const map: Record<string, string> = {
      '蜂鸣器': '00',
      'music1': '01',
      'music2': '02',
      'music3': '03',
      'music4': '04',
      'music5': '05',
    };
    return map[value] ?? '00';
  }

  // 音量等级映射
  function getMusicSetCode(value: string): string {
    const map: Record<string, string> = {
      'L1': '00',
      'L2': '01',
      'L3': '02',
      'L4': '03',
      'L5': '04',
    };
    return map[value] ?? '00';
  }

  useEffect(() => {
    // 当切换时间制式时更新选择器位置
    if (is24HourMode) {
      const hour24 = apm === 'PM' && hour !== '12' 
        ? parseInt(hour) + 12 
        : apm === 'AM' && hour === '12' 
          ? 0 
          : parseInt(hour);
      setSelectedValues([hour24, minOptions.indexOf(min)]);
    } else {
      const hour12 = hour === '12' ? 11 : parseInt(hour) - 1;
      setSelectedValues([apmOptions.indexOf(apm), hour12, minOptions.indexOf(min)]);
    }
  }, [is24HourMode, apm, hour, min]);

  return (
    <>
      <NavBar leftText="Home"/>
      <View className={styles.view}>
        <view className={styles.background}>
          <view className={styles.up}>
            <view className={styles.top}>
              <image src={require('@/pages/AlarmSettings/imgs/left.png')} className={styles.icon1} onClick={ClockSetting}/>
              <view className={styles.title}>{Strings.getLang("alarmSetting")}</view>
            </view>
            {is24HourMode ? (
              <Picker
                mode="multiSelector"
                range={[hour24Options, minOptions]}
                value={[
                  // 关键修改：根据当前时间计算24小时制位置
                  apm === 'PM' && hour !== '12' 
                    ? parseInt(hour) + 12 
                    : apm === 'AM' && hour === '12' 
                      ? 0 
                      : parseInt(hour),
                  minOptions.indexOf(min)
                ]}
                onChange={(e) => {
                  // 处理24小时制选择
                  const selectedHour24 = hour24Options[e.detail.value[0]];
                  const selectedMin = minOptions[e.detail.value[1]];
                  
                  // 转换为12小时制存储（保持原有逻辑）
                  const hour24 = parseInt(selectedHour24);
                  const hour12 = hour24 % 12 || 12;
                  const newApm = hour24 >= 12 ? 'PM' : 'AM';
                  
                  setApm(newApm);
                  setHour(hour12.toString().padStart(2, '0'));
                  setMin(selectedMin);
                  
                  // 存储格式仍为 "PM 03:45" 这样的12小时制
                  saveAndPrintSelection(newApm, hour12.toString().padStart(2, '0'), selectedMin);
                }}
                className={styles.timeView}
                disabled={showOutPicker}
              >
                <View className={styles.timePicker}>
                  <View className={styles.hour}>
                    {apm === 'PM' && hour !== '12' 
                      ? (parseInt(hour) + 12).toString().padStart(2, '0')
                      : apm === 'AM' && hour === '12'
                        ? '00'
                        : hour.padStart(2, '0')}
                  </View>
                  <View className={styles.colon}>:</View>
                  <View className={styles.min}>{min}</View>
                </View>
              </Picker>
            ) : (
              // 原有12小时制Picker保持不变
              <Picker
                mode="multiSelector"
                range={[apmOptions, hourOptions, minOptions]}
                value={selectedValues}
                onChange={handleTimeChange}
                className={styles.timeView}
                disabled={showOutPicker}
              >
                <View className={styles.timePicker}>
                  <View className={styles.AmOrPm}>{apm}</View>
                  <View className={styles.hour}>{hour}</View>
                  <View className={styles.colon}>:</View>
                  <View className={styles.min}>{min}</View>
                </View>
              </Picker>
            )}
          </view>

          {showOutPicker && (
  <View style={{
    width: '100%',
    display: 'flex',
    justifyContent: 'center',
    paddingLeft: '10%',
    paddingRight: '10%'
  }}>
    <View style={{
      width: '100%',
      height: '250px',
      backgroundColor: '#fff',
      border: '1px solid #eee',
      borderRadius: '16rpx',
      overflow: 'hidden'
    }}>
      <PickerView
        value={[
          apmOptions.indexOf(apm),
          hour === '12' ? 11 : parseInt(hour) - 1, // 修复索引：01→0, 12→11
          parseInt(min)
        ]}
        onChange={(e) => {
          const newApm = apmOptions[e.detail.value[0]] as 'AM' | 'PM';
          const newHour = (e.detail.value[1] + 1).toString().padStart(2, '0'); // 转回1-12
          const newMin = minOptions[e.detail.value[2]];
          
          setApm(newApm);
          setHour(newHour);
          setMin(newMin);
          saveAndPrintSelection(newApm, newHour, newMin);
        }}
        style={{ width: '100%', height: '100%' }}
        indicatorStyle={{
          height: '50px',
          backgroundColor: 'rgba(0,0,0,0.05)'
        }}
      >
        {/* AM/PM 列 - 保持不变 */}
        <PickerViewColumn>
          {['AM', 'PM'].map((item, i) => (
            <View key={i} style={{
              height: '50px',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              fontSize: '20px'
            }}>
              {item}
            </View>
          ))}
        </PickerViewColumn>

        {/* 小时列 - 保持1-12显示 */}
        <PickerViewColumn>
          {Array.from({length:12}, (_,i) => (i+1).toString().padStart(2,'0')).map((item,i) => (
            <View key={i} style={{
              height: '50px',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              fontSize: '20px'
            }}>
              {item}
            </View>
          ))}
        </PickerViewColumn>

        {/* 分钟列 - 保持不变 */}
        <PickerViewColumn>
          {Array.from({length:60}, (_,i) => i.toString().padStart(2,'0')).map((item,i) => (
            <View key={i} style={{
              height: '50px',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              fontSize: '20px'
            }}>
              {item}
            </View>
          ))}
        </PickerViewColumn>
      </PickerView>
    </View>
  </View>
)}

          {showCycle && (
            <view className={styles.cycle}>
              <view className={styles.cycle_title}>
                <view className={styles.cycle_text}>{Strings.getLang("cycle")}</view>
              </view>
              {daysOfWeek.map((day, index) => (
                <view
                  className={day === Strings.getLang("sunday") ? styles.cycle_itemd : styles.cycle_item}
                  key={day}
                >
                  <view className={day === Strings.getLang("sunday") ? styles.cycle_textd : styles.cycle_text}>
                    {day}
                  </view>
                  <view className={day === Strings.getLang("sunday") ? styles.cycle_checkd : styles.cycle_check}>
                    <Switch
                      type="checkbox"
                      checked={checkedStates[index]}
                      onChange={() => handleSwitchChange(index)}
                      color="#0090ff"
                    />
                  </view>
                </view>
              ))}
            </view>
          )}

          {/* {showClockPause && (
            <view className={styles.otherOption}>
              <image src={require('@/pages/AlarmSettings/imgs/clock.png')} className={styles.icon2} />
              <view className={styles.text0}>闹钟暂停</view>
              <Picker
                mode="selector"
                range={clockPauseOptions}
                onChange={(e) => setClockPauseMin(clockPauseOptions[e.detail.value])}
              >
                <view className={styles.coptions}>{clockPauseMin}</view>
              </Picker>
            </view>
          )} */}

          {showMusic1 && (
            <view className={styles.otherOption}>
              <image src={require('@/pages/AlarmSettings/imgs/music1.png')} className={styles.icon2} />
              <view className={styles.text0}>音乐</view>
              {musicOptions.length >= 2 ? (
              <Picker
                mode="selector"
                range={musicOptions}
                onChange={(e) => setMusic(musicOptions[e.detail.value])}
              >
                <view className={styles.coptions}>{music}</view>
              </Picker>
          ) : (
            <view className={styles.coptions}>{music}</view> // 不可点击，仅展示
          )}
            </view>
          )}

          {showMusic2 && (
            <view className={styles.otherOption}>
              <image src={require('@/pages/AlarmSettings/imgs/music2.png')} className={styles.icon2} />
              <view className={styles.text0}>音量</view>
              {musicSetOptions.length >= 2 ? (
                <Picker
                  mode="selector"
                  range={musicSetOptions}
                  onChange={(e) => setMusicSet(musicSetOptions[e.detail.value])}
                >
                  <view className={styles.coptions}>{musicSet}</view>
                </Picker>
              ) : (
                <view className={styles.coptions}>{musicSet}</view>
              )}
            </view>
          )}
          {/* <Button onClick={() => setTimeByHex("0800")}>
          时间设置
          </Button>
          <Button onClick={() => applyHexToSwitches("1c")}>
          周期设置
          </Button> */}
          <Button 
            onClick={toggleTimeMode}
            style={{ margin: '10px' }}
          >
            {is24HourMode ? '切换12小时制' : '切换24小时制'}
          </Button>
        </view>
      </View>
    </>
  );
}

export default Home;

// Removed the conflicting local useState function declaration
