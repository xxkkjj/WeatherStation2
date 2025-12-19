// import React from 'react';
import React, { useCallback, useState,useEffect, useRef } from 'react';
import { router, Text, View, onDpDataChange, switchTab, navigateTo, usePageEvent,getDpsInfos, Swiper, SwiperItem, ScrollView, stopPullDownRefresh, map, getSystemInfoSync, getStorage, getWeathers, outdoor, openOTAUpgrade, checkOTAUpgradeStatus, showModal, getStatisticsRangDay, registerOTACompleted, Input, setStorage } from '@ray-js/ray';
import Styles from './index.module.less';
import { Card } from '@/components/card';
import { IconFont } from '@/components';
import { NavBar, Tabbar, TabbarItem, Image } from '@ray-js/smart-ui';
import Strings from '@/i18n';
import { RootDevice } from './components/rootDevice';
import { useDevice } from "@ray-js/panel-sdk";
import { useAppConfig } from "@/hooks/useAppConfig";
import { startPullDownRefresh } from '@ray-js/ray'

import Layout from '@/components/layout';
import { log,  } from '@ray-js/panel-sdk/lib/sdm/utils';
import { base64ToRaw } from '@ray-js/panel-sdk/lib/utils';

//定义swiperData类型
type SwiperItem = {
  title: string;
  icon: any;
  value: string | number;
  unit: string;
  time: string;
  no: string;
  img0?: string;
};

export function Home() {
  const latestMissingNosRef = useRef<string[]>([]);

  const refreshingRef = useRef(false);

  const lastValidValuesRef = useRef<Record<string, string | number>>({});
  // 设备信息
  const { publishDps } = ty.device;
  const deviceId = useDevice(device => device.devInfo.devId);

  const devName = useDevice(d => d.devInfo.name);

  //底部栏是否为swiper：
  const [isSwiper,setisSwiper] = useState(false)

  const [realheight,setrealheight] = useState(1068)
  // 排序弹窗要显示的去重一维数据
  const [options, setOptions] = useState([]);
  // 用户选中的no顺序
  const [sortedNos, setSortedNos] = useState([]);
  // 存储用户选择后的no顺序
  const [savesortedNos,setsavesortedNos] = useState([]);
  //四通道名称：
  const DEFAULT_CH_NAMES = [
    Strings.getLang("indoor"),
    Strings.getLang("outdoor1"),
    Strings.getLang("outdoor2"),
    Strings.getLang("outdoor3")
  ];
  
  const [ch_names, setch_names] = useState(["", "", "", ""]);

  // 标记是否修改
  const [ch_customized, setch_customized] = useState([false, false, false, false]);
  // 更新指定索引的频道名
  const updateChannel = (index: number, newName: string) => {
    const validatedName = newName.trim();
    
    // 更新本地状态：空值时保持默认显示
    setch_names(prev => {
      const updated = [...prev];
      updated[index] = validatedName; // 直接存储输入值（可能是空字符串）
      return updated;
    });
    
    // 更新自定义标记
    setch_customized(prev => {
      const updated = [...prev];
      updated[index] = !!validatedName; // 空字符串时为 false
      return updated;
    });
  }
  //scroll渲染最新数据：
  const [scrollnum,setscrollnum] = useState([]);

  //swiper渲染最新数据
  const [latestData, setLatestData] = useState([]);
  // 在组件顶部添加
  const [isInitialized, setIsInitialized] = useState(false);
  // 在组件顶部(useState附近)添加这两个状态
  const [isAlarmAvailable, setIsAlarmAvailable] = useState(true); // 控制闹钟Tab是否显示
  const [isAlertAvailable, setIsAlertAvailable] = useState(true); // 控制报警器Tab是否显示
  
  // 室内温度
  const [IndoorTemperature, setIndoorTemperature] = useState(0);
  //室内湿度
  const [IndoorHumidity, setIndoorHumidity] = useState(0);

  //室外温度1
  const [Outdoortemperature, setOutdoortemperature] = useState(0);

  //室外湿度 1
  const [Outdoorhumidity, setOutdoorhumidity] = useState(0);

  //室外温湿度23
  const [Outdoortemperature1, setOutdoortemperature1] = useState<number | undefined>(undefined);
  const [Outdoorhumidity1, setOutdoorhumidity1] = useState<number | undefined>(undefined);
  const [Outdoortemperature2, setOutdoortemperature2] = useState<number | undefined>(undefined);
  const [Outdoorhumidity2, setOutdoorhumidity2] = useState<number | undefined>(undefined);

  //大气压力
  const [inHg, setinHg] = useState<number | undefined>(undefined);

  // 平均风速
  const [dpData, setDpData] = useState<number | undefined>(undefined);;
  //阵风
  const [gust, setgust] = useState<number | undefined>(undefined);
  //风向
  const [windDirection, setWindDirection] = useState(undefined);

  //显示数据：
  const [views, setViews] = useState<any[]>([]);
  // const windDirection = 'N';

  //各项天气系数：
  const [rainhour, setRainHour] = useState<number | undefined>(undefined);
  const [rainday, setRainDay] = useState<number | undefined>(undefined);
  const [sun, setSun] = useState<number | undefined>(undefined);
  const [light, setlight] = useState<number | undefined>(undefined);
  const [otmp, setOtmp] = useState<number | undefined>(undefined);
  const [ptmp, setPtmp] = useState<number | undefined>(undefined);
  const [hotnum, setHotnum] = useState<number | undefined>(undefined);
  const [coldnum, setColdnum] = useState<number | undefined>(undefined);
  const [excoldnum,setExcoldnum] = useState("NN.N")
  const [exhotnum,setExhotnum] = useState("NN.N")

  const [xiao,setXiao] = useState("comfortable");

  //今日天气图标序号
  const [todayweather,settodayweather] = useState("")
  const [todayweatherTempMax,settodayweatherTempMax] = useState(0)
  const [todayweatherTempMin,settodayweatherTempMin] = useState(0)

  //数值单位
  const [tempunit,setTempunit] = useState("℃");
  const [preunit,setPreunit] = useState("hpa");
  const [windunit,setWindunit] = useState("km/h");
  const [rainunit,setRainunit] = useState("mm");

  //自定义通道名称：
  const [showDialog, setShowDialog] = useState(false);
  const [dialogContent, setDialogContent] = useState("");
  const [inputValue, setInputValue] = useState(""); // 输入框内容
  const [indoorText, setIndoorText] = useState("");   // 空代表未自定义
  const [outdoorText, setOutdoorText] = useState("");
  const [currentTarget, setCurrentTarget] = useState<'indoor' | 'outdoor' | null>(null);
  //轮播图部分的修改：
  const [currentSwiperItem, setCurrentSwiperItem] = useState<SwiperItem | null>(null);
  // 定义单位映射
  const unitMap = {
    "01": ["℃", "℉"],               // 温度单位
    "02": ["hpa", "inHg", "mmHg"],  // 气压单位
    "03": ["km/h", "MPH", "m/s"],   // 风速单位
    "04": ["mm", "INCH"],           // 降雨量单位
  };

  //温度报警开关数组：
  const [AlertSwitchs, setAlertSwitchs] = useState<any[]>([]);

  //温度报警显示：
  const [indoorShowUp, setIndoorShowUp] = useState(false);      // 室内上限
  const [indoorShowDown, setIndoorShowDown] = useState(false);  // 室内下限

  const [outdoor1ShowUp, setOutdoor1ShowUp] = useState(false);  // 室外1上限
  const [outdoor1ShowDown, setOutdoor1ShowDown] = useState(false);

  const [outdoor2ShowUp, setOutdoor2ShowUp] = useState(false);  // 室外2上限
  const [outdoor2ShowDown, setOutdoor2ShowDown] = useState(false);

  const [outdoor3ShowUp, setOutdoor3ShowUp] = useState(false);  // 室外3上限
  const [outdoor3ShowDown, setOutdoor3ShowDown] = useState(false);
  // 湿度报警显示状态变量
  const [indoorHumidityShowUp, setIndoorHumidityShowUp] = useState(false);      // 室内湿度上限
  const [indoorHumidityShowDown, setIndoorHumidityShowDown] = useState(false);  // 室内湿度下限

  const [outdoor1HumidityShowUp, setOutdoor1HumidityShowUp] = useState(false);  // 室外1湿度上限
  const [outdoor1HumidityShowDown, setOutdoor1HumidityShowDown] = useState(false);

  const [outdoor2HumidityShowUp, setOutdoor2HumidityShowUp] = useState(false);  // 室外2湿度上限
  const [outdoor2HumidityShowDown, setOutdoor2HumidityShowDown] = useState(false);

  const [outdoor3HumidityShowUp, setOutdoor3HumidityShowUp] = useState(false);  // 室外3湿度上限
  const [outdoor3HumidityShowDown, setOutdoor3HumidityShowDown] = useState(false);

  //被渲染数组的显示状态判断
  const getValueWithStatus = (no, value) => {
    const view = views.find(v => v.no.toLowerCase() === no.toLowerCase());
    const status = view?.status;

    if (status === '01') return 'hh';
    if (status === '02') return 'LL';
    if (status === '03') return '--';

    if(no === "6a" || no === "6c" || no === "73" || no === "74"){
      return isNaN(Number(value)) ? value : Math.round(Number(value)); 
    }
    else{
      return isNaN(Number(value)) ? value : Number(value).toFixed(1); 
    }  
  };
  

  //定位
  const [Location,setLocation] = useState("北京市");

  const back = useCallback(() => {
    log.info('back')

    router.back();
  }, []);


  const [active, setActive] = React.useState(0);
  
  const onChange = e => {
    // 获取当前实际显示的Tab列表
    const visibleTabs = [];
    if (isAlarmAvailable) visibleTabs.push('alarm');
    if (isAlertAvailable) visibleTabs.push('alert');
    visibleTabs.push('history', 'settings');

    // 根据点击的物理索引获取对应的Tab类型
    const targetTab = visibleTabs[e.detail];

    // 执行跳转
    switch(targetTab) {
      case 'alarm':
        navigateTo({ url: '/pages/Alarm/index?type=1' });
        break;
      case 'alert':
        navigateTo({ url: '/pages/TemmpAlert/index' });
        break;
      case 'history':
        navigateTo({ url: '/pages/AlarmSetting/index' });
        break;
      case 'settings':
        navigateTo({ url: '/pages/setting/index' });
        break;
      default:
        console.warn('未知的Tab索引:', e.detail);
    }
  };

  useEffect(() => {
    if (deviceId) {
      console.log("首次 deviceId 准备完成，初始化数据");
      getData();
      getBasicDpid();
      assignBasicDpid();
    }
  }, [deviceId]);

  
  const hexToDecimalArray = (hexString) => {
    const hexArray = hexString.match(/.{1,2}/g) || [];
    return hexArray.map(hex => parseInt(hex, 16));
  };

  //电池图片参数预设：
  const [battery1, setbattery1] = useState('');
  const [battery2, setbattery2] = useState('');
  const [battery3, setbattery3] = useState('');
  const [battery4, setbattery4] = useState('');

  //重排序数据缓存数组：
  const [filteredData, setFilteredData] = useState<SwiperItem[][]>([]);
  const [reorderIndexMap, setReorderIndexMap] = useState<number[] | null>(null);
  //预设渲染数据
  const buildSwiperData = (units: {
  tempunit: string;
  preunit: string;
  windunit: string;
  rainunit: string;
}): SwiperItem[][] => {
  const { tempunit, preunit, windunit, rainunit } = units;
  console.log("风向", windDirection);
  return [
    [
      {
        title: Strings.getLang("temper"),
        icon: require('@/pages/assets/rizhaosa.png'),
        value: getSafeConvertedValue('69', Outdoortemperature1, 'temperature', tempunit),
        unit: tempunit,
        time: Strings.getLang("outdoor2"),
        no: '69',
        img0: battery3
      },
      {
        title: Strings.getLang('humidity'),
        icon: require('@/pages/assets/shuidiyou.png'),
        value: getSafeConvertedValue('6a', Outdoorhumidity1, 'humidity', '%'),
        unit: '%',
        time: Strings.getLang("outdoor2"),
        no: '6a'
      },
      {
        title: Strings.getLang("temper"),
        icon: require('@/pages/assets/temp2.png'),
        value: getSafeConvertedValue('6b', Outdoortemperature2, 'temperature', tempunit),
        unit: tempunit,
        time: Strings.getLang("outdoor3"),
        no: '6b',
        img0: battery4
      },
      {
        title: Strings.getLang('humidity'),
        icon: require('@/pages/assets/shuidiyou.png'),
        value: getSafeConvertedValue('6c', Outdoorhumidity2, 'humidity', '%'),
        unit: '%',
        time: Strings.getLang("outdoor3"),
        no: '6c'
      }
    ],
    [
      {
        title: Strings.getLang('pressure'),
        icon: require('@/pages/assets/pressure.png'),
        value: getSafeConvertedValue('6d', inHg, 'pressure', preunit),
        unit: preunit,
        time: '',
        no: '6d'
      },
      {
        title: Strings.getLang('windDirection'),
        icon: require('@/pages/assets/wd.png'),
        value: getSafeConvertedValue('70', windDirection, 'text', ''),
        unit: '',
        time: '',
        no: '70'
      },
      {
        title: Strings.getLang('windSpeed'),
        icon: require('@/pages/assets/windspeed.png'),
        value: getSafeConvertedValue('6e', dpData, 'windSpeed', windunit),
        unit: windunit,
        time: '',
        no: '6e'
      },
      {
        title: Strings.getLang('gust'),
        icon: require('@/pages/assets/gust.png'),
        value: getSafeConvertedValue('6f', gust, 'windSpeed', windunit),
        unit: windunit,
        time: '',
        no: '6f'
      }
    ],
    [
      {
        title: Strings.getLang('rainfall'),
        icon: require('@/pages/assets/hourRain.png'),
        value: getSafeConvertedValue('71', rainhour, 'rainfall', rainunit),
        unit: rainunit,
        time: Strings.getLang('oneHour'),
        no: '71'
      },
      {
        title: Strings.getLang('rainfall'),
        icon: require('@/pages/assets/dayRain.png'),
        value: getSafeConvertedValue('72', rainday, 'rainfall', rainunit),
        unit: rainunit,
        time: Strings.getLang('todayText'),
        no: '72'
      },
      {
        title: Strings.getLang('uvIndex'),
        icon: require('@/pages/assets/UVindex.png'),
        value: getSafeConvertedValue('73', light, 'uv', ''),
        unit: '',
        time: '',
        no: '73'
      },
      {
        title: Strings.getLang('solarRadiation'),
        icon: require('@/pages/assets/sunlight.png'),
        value: getSafeConvertedValue('74', sun, 'light', ''),
        unit: 'Klux',
        time: '',
        no: '74'
      }
    ],
    [
      {
        title: Strings.getLang('dewPoint'),
        icon: require('@/pages/assets/dewpoint.png'),
        value: getSafeConvertedValue('75', otmp, 'temperature', tempunit),
        unit: tempunit,
        time: '',
        no: '75'
      },
      {
        title: Strings.getLang('feelsLike'),
        icon: require('@/pages/assets/feellikes.png'),
        value: getSafeConvertedValue('7b', ptmp, 'temperature', tempunit),
        unit: tempunit,
        time: '',
        no: '7b'
      },
      {
        title: Strings.getLang('heatIndex'),
        icon: require('@/pages/assets/heatindex.png'),
        value: getSafeConvertedValue('7c', hotnum, 'temperature', tempunit),
        unit: tempunit,
        time: '',
        no: '7c',
      },
      {
        title: Strings.getLang('windChill'),
        icon: require('@/pages/assets/windchill.png'),
        value: getSafeConvertedValue('7d', coldnum, 'temperature', tempunit),
        unit: tempunit,
        time: '',
        no: '7d',
      }
    ]
  ];
};

  // 初始化swiperData
  const [swiperData, setSwiperData] = useState<SwiperItem[][]>([]);
  const [originSwiperData, setOriginSwiperData] = useState<SwiperItem[][]>([]);
  
  useEffect(() => {
    const units = { tempunit, preunit, windunit, rainunit };
    const origin = buildSwiperData(units);
    setOriginSwiperData(origin);
  }, [tempunit, preunit, windunit, rainunit,
    Outdoortemperature1, Outdoortemperature2, otmp, ptmp,
    inHg, gust, dpData, rainhour, rainday,
    light, sun, hotnum, coldnum,
    Outdoorhumidity1, Outdoorhumidity2,
    battery3, battery4
  ]);

  function refreshFilteredSwiperData(origin: SwiperItem[][], missingNos: string[]) {
    const filtered = filterAndFillSwiperData(origin, missingNos);
    setFilteredData(filtered);
    setSwiperData(filtered);
    setLatestData(filtered);
    console.log('✅ 已根据新origin和missingNos刷新filteredData');
  }

  const filterAndFillSwiperData = (
    originalData: SwiperItem[][],
    noList: string[] // 例如 ['6a', '7d']
  ): SwiperItem[][] => {
    console.log('=== 开始处理 swiperData 缺项过滤 ===');

    // 1. 标准化为小写比较
    const lowerNoList = noList.map(no => no.toLowerCase());

    // 2. 扁平化并去重（忽略 no 大小写）
    const uniqueItems = originalData
      .flat()
      .filter((item, index, self) =>
        index === self.findIndex(i => i.no.toLowerCase() === item.no.toLowerCase())
      );

    // 3. 过滤掉缺失项
    const filteredItems = uniqueItems.filter(item => !lowerNoList.includes(item.no.toLowerCase()));
    console.log('保留项 no：', filteredItems.map(i => i.no));

    // 4. 按每 4 项分组，最后一组不足则从上一组补足
    const grouped: SwiperItem[][] = [];
    for (let i = 0; i < filteredItems.length; i += 4) {
      let group = filteredItems.slice(i, i + 4);

      if (group.length < 4 && grouped.length > 0) {
        const prevGroup = grouped[grouped.length - 1];
        const fillCount = 4 - group.length;
        const fillItems = prevGroup.slice(-fillCount).map(item => ({ ...item }));
        group = [...fillItems, ...group];
      }

      grouped.push(group);
    }

    console.log('最终分组结果：', grouped.map(g => g.map(i => i.no)));
    console.log('=== 处理结束 ===');

    return grouped;
  };



  // 解析电池数据并返回对应状态码
  function getBatteryInfoArray(batteryData: string): { index: number; status: string }[] {
    const batteryInfo: { index: number; status: string }[] = [];

    // 确保数据长度是 4 的倍数
    if (batteryData.length % 4 !== 0) {
      console.error("电池数据格式错误:", batteryData);
      return batteryInfo;
    }

    // 遍历数据，每 4 个字符解析一组
    for (let i = 0; i < batteryData.length; i += 4) {
      const batterySegment = batteryData.substring(i, i + 4); // 4 位一组
      const batteryIndex = parseInt(batterySegment.substring(0, 2), 16); // 前两位是电池序号
      const batteryStatus = batterySegment.substring(2, 4); // 后两位是状态码

      // 存入数组，只返回电池序号和状态码
      batteryInfo.push({ index: batteryIndex, status: batteryStatus });
    }

    return batteryInfo;
  }

  var batterydata;
  var batteryImg;
  //十六进制转二进制
  const hexToBinary = (hexString: string): string => {
    // 去除可能的 '0x' 前缀
    const cleanHex = hexString.replace(/^0x/, '');
    // 十六进制 → 十进制 → 二进制
    return parseInt(cleanHex, 16).toString(2);
  };

  function base64ToHex(base64) {
    return base64ToRaw(base64);
  }

  usePageEvent('onLoad', () => {
    console.log("测试onLoad加载")
  })
  useEffect(() => {
    console.log("测试useeffect加载")
    //获取来自设备的数据:
    getData();  
    //天气数据栏初始化:
    getBasicDpid();
    }, []);
  //从设备获取数据：
  usePageEvent('onShow', () => {
   //获取来自设备的数据:
    getData();  
    //天气数据栏初始化:
    getBasicDpid();

    assignBasicDpid();
  });
  useEffect(() => {
  // 先执行一次
  assignBasicDpid();

  // 设置定时器
  const interval = setInterval(() => {
    getData();
    getBasicDpid();
    assignBasicDpid();
  }, 500);

  // 组件卸载时清理定时器
  return () => clearInterval(interval);
}, []);
  // 接收来自设备的数据的方法：
  function getData(){
    console.log("测试onShow加载");
    // 接收来自设备的数据
    getDpsInfos({
      devId: deviceId,
      gwId: deviceId,
    })
    .then(res => {
      if (!res || !Array.isArray(res)) {
        console.log("获取的数据为空或格式不正确");
        return;
      }
      
      // 闹钟设置 (dpId: 131)
      const dp131 = res.find(item => item.dpId == 131);
      if (dp131 && dp131.value) {
        try {
          const baseData = base64ToRaw(dp131.value);
          const index7F = baseData.indexOf("7f");
          const after7F = index7F !== -1 ? baseData.substr(index7F + 2, 2) : null;
          const index80 = baseData.indexOf("80");
          const after80 = index80 !== -1 ? baseData.substr(index80 + 2, 2) : null;
          setIsAlarmAvailable(Number(after7F) > 0);
          setIsAlertAvailable(Number(after80) > 0);
        } catch (error) {
          console.log("处理 dpId 131 数据时出错:", error);
        }
      } else {
        console.log("dpId 131 不存在或值为空");
        const baseData = "7f00000000800865666768696a6b6c812b";
          const index7F = baseData.indexOf("7f");
          const after7F = index7F !== -1 ? baseData.substr(index7F + 2, 2) : null;
          const index80 = baseData.indexOf("80");
          const after80 = index80 !== -1 ? baseData.substr(index80 + 2, 2) : null;
          setIsAlarmAvailable(Number(after7F) > 0);
          setIsAlertAvailable(Number(after80) > 0);
      }

      // ✅ dpId 130：电量设置
  const dp130 = res.find(item => item.dpId === 130);
  if ((dp130.value === undefined || dp130.value === null) || dp130.value === "") {
    console.log("dpId 130 不存在或 value 为空，不显示电池图标");
    setbattery1("");
    setbattery2("");
    setbattery3("");
    setbattery4("");
  } else {
    try {
      console.log("电量原始值:", dp130.value);
      const rawBatteryData = base64ToRaw(dp130.value);
      const batterydata = rawBatteryData.toString();
      console.log("电量转换：" + batterydata);

      const batteryInfoArray = getBatteryInfoArray(batterydata);
      console.log("解析电池数组:", batteryInfoArray);

      const getSafeStatus = (arr: any[], index: number): string =>
        arr && arr[index] && typeof arr[index].status === 'string' ? arr[index].status : "00";

      setbattery1(getSafeStatus(batteryInfoArray, 0));
      setbattery2(getSafeStatus(batteryInfoArray, 1));
      setbattery3(getSafeStatus(batteryInfoArray, 2));
      setbattery4(getSafeStatus(batteryInfoArray, 3));

    } catch (error) {
      console.log("处理 dpId 130 数据时出错:", error);
      setbattery1("");
      setbattery2("");
      setbattery3("");
      setbattery4("");
    }
  }
    })
    .catch(error => {
      console.log("获取设备数据失败：" + error);
      console.error("获取设备数据失败，使用默认值", error);
      setch_names(DEFAULT_CH_NAMES);
      setIndoorText(DEFAULT_CH_NAMES[0]);
      setOutdoorText(DEFAULT_CH_NAMES[1]);
    });
  }
  
  useEffect(()=>{
    console.log("电量监听：",battery1,battery2,battery3,battery4)
    console.log("数值电量监听：",swiperData)
  },[battery1,battery2,battery3,battery4])

  function getBasicDpid(){
    // 接收来自设备的数据
    getDpsInfos({
      devId: deviceId,
      gwId: deviceId,
    })
    .then(res => {
      console.log("初始数值："+JSON.stringify(res))
      console.log("初始数值来源ID："+deviceId)
      const missingNos: string[] = []; // 改为直接存储十六进制no

      // 十进制dpId到十六进制no的映射（新增101,103,105,107）
      const dpIdToNoMap: Record<number, string> = {
        101: '65', 102: '66', 103: '67', 104: '68',
        105: '69', 106: '6A', 107: '6B', 108: '6C',109:"6D",
        110: '6E', 111: '6F', 112: '70', 113: '71',
        114: '72', 115: '73', 116: '74', 117: '75',
        123: '7B', 124: '7C', 125: '7D', 131: '83'
      };

      // 检查函数（复用逻辑）
      const checkAndSet = (dpId: number, setter: (val: any) => void) => {
        const item = res.find(i => i.dpId === dpId);
        if (item?.value !== undefined) {
          setter(item.value);
        } else {
          const no = dpIdToNoMap[dpId];
          if (no) missingNos.push(no);
        }
      };

      // ============= 新增部分开始 =============
      // 仅检查不赋值的dpId（101,103,105,107）
      [101, 103, 105, 107].forEach(dpId => {
        if (!res.some(item => item.dpId === dpId)) {
          const no = dpIdToNoMap[dpId];
          if (no) {
            console.log(`dpId ${dpId} (no: ${no}) 不存在`);
            missingNos.push(no);
          }
        }
      });
      // ============= 新增部分结束 =============

      // 1. 基础设置 (dpId: 102, 104, 106, 108)
      checkAndSet(102, v => setIndoorHumidity(Number(v) / 10));
      checkAndSet(104, v => setOutdoorhumidity(Number(v) / 10));
      checkAndSet(106, v => setOutdoorhumidity1(Number(v) / 10));
      checkAndSet(108, v => setOutdoorhumidity2(Number(v) / 10));

      // 2. 天气数据 (dpId: 110-117)
      checkAndSet(109, v => setinHg(Number(v)));
      checkAndSet(110, v => setDpData(Number(v)/10));
      checkAndSet(111, v => setgust(Number(v)/10));
      checkAndSet(112, v => setWindDirection(v));
      checkAndSet(113, v => setRainHour(Number(v)/100));
      checkAndSet(114, v => setRainDay(Number(v)/100));
      checkAndSet(115, v => setlight(Number(v)));
      checkAndSet(116, v => setSun(Number(v)));
      checkAndSet(117, v => setOtmp(Number(v) / 10));

      // 3. 其他数据 (dpId: 123-126)
      checkAndSet(123, v => setPtmp(Number(v) / 10));
      checkAndSet(124, v => setHotnum(Number(v) / 10));
      checkAndSet(125, v => setColdnum(Number(v) / 10));
      checkAndSet(126, v => setXiao(v));

      // 打印缺失的no
      // 构造新origin
      latestMissingNosRef.current = missingNos;
      // refreshAll(); // 不再自己重建

      // // 保存missingNos
      // latestMissingNosRef.current = missingNos;

      // 处理状态数据
      handleStatusData(res);
      // 处理单位数据
      handleUnitData(res);
      // 处理温度数据
      handleTemperatureData(res);

      // 根据是否有缺失项刷新
      if (missingNos.length > 0) {
        console.log('以下no不存在或值为:', missingNos);
        // refreshFilteredSwiperData(origin, missingNos);
        setscrollnum(missingNos)
      } else {
        console.log('所有no都存在');
        // setFilteredData(origin);
        // setSwiperData(origin);
        // setLatestData(origin);
      }

    })
    .catch(error => {
      console.log("失败：" + error);
    });
  }

  function assignBasicDpid() {
    getDpsInfos({
      devId: deviceId,
      gwId: deviceId,
    })
      .then(res => {
        const getDpVal = (dpId: number) =>
          res.find(i => i.dpId === dpId)?.value;

        // 基础设置（全为 number）
        safeAssignNumber(getDpVal(102), setIndoorHumidity, v => v / 10);
        safeAssignNumber(getDpVal(104), setOutdoorhumidity, v => v / 10);
        safeAssignNumber(getDpVal(106), setOutdoorhumidity1, v => v / 10);
        safeAssignNumber(getDpVal(108), setOutdoorhumidity2, v => v / 10);

        // 天气数据
        safeAssignNumber(getDpVal(109), setinHg);
        safeAssignNumber(getDpVal(110), setDpData,v => v / 10);
        safeAssignNumber(getDpVal(111), setgust,v => v / 10);
        safeAssignString(getDpVal(112), setWindDirection); // 👈 是字符串！
        safeAssignNumber(getDpVal(113), setRainHour, v => v / 100);
        safeAssignNumber(getDpVal(114), setRainDay, v => v / 100);
        safeAssignNumber(getDpVal(115), setlight, v => v);
        safeAssignNumber(getDpVal(116), setSun, v => v);
        safeAssignNumber(getDpVal(117), setOtmp, v => v / 10);

        // 其他数据
        safeAssignNumber(getDpVal(123), setPtmp, v => v / 10);
        safeAssignNumber(getDpVal(124), setHotnum, v => v / 10);
        safeAssignNumber(getDpVal(125), setColdnum, v => v / 10);
      })
      .catch(error => {
        console.log('赋值失败：' + error);
      });
  }

  // 单位、显示状态修改：
  const handleUnitData = (res: any) => {
    let unitHex = "";
    if(res.find(item => item.dpId == 129).value === undefined){
      unitHex = "0100020003000400"; // 默认单位
    } else {
      unitHex = base64ToRaw(res.find(item => item.dpId == 129).value);
    }
    
    console.log("单位转换：", unitHex);
    updateUnits(unitHex);
    
    // 返回解析后的单位用于日志
    return {
      Tunit: unitHex.slice(2, 4),
      Punit: unitHex.slice(6, 8),
      Wunit: unitHex.slice(10, 12),
      Runit: unitHex.slice(14, 16)
    };
  };

  const handleStatusData = (res: any) => {
    const dp133Item = res.find(item => item.dpId === 133);
    let statusRaw;
    if (dp133Item && dp133Item.value) {
      statusRaw = base64ToRaw(dp133Item.value);
    } else {
      console.error("133值错误：未找到dpId=133的项或value值为空");
      // 可以根据需要设置statusRaw的默认值
      statusRaw = "650066006700680069006a006b006c006d006e006e006f0070007100720073007400750076007700780079007a007b007c007d00"; // 或其他默认值
    }
    console.log("显示状态:", statusRaw);
    
    const parsed = parseStatusString(statusRaw);
    setViews(parsed);
    
    console.log("本地显示状态：", parsed);
    return parsed;
  };

  const handleTemperatureData = (res: any) => {
    const safeSetNumber = (dpId: number, setter: (val: number) => void, divide = 10) => {
      const item = res.find(i => i.dpId === dpId);
      if (item && item.value != null && !isNaN(Number(item.value))) {
        setter(Number(item.value) / divide);
      } else {
        console.warn(`dpId ${dpId} 数据无效，跳过赋值`);
      }
    };

    safeSetNumber(101, setIndoorTemperature);
    safeSetNumber(103, setOutdoortemperature);
    safeSetNumber(105, setOutdoortemperature1);
    safeSetNumber(107, setOutdoortemperature2);
  };
  // 从设备获取数据：
  const useFetchLatestData = () => {
    console.log("启动数据获取逻辑...");

    let intervalId: NodeJS.Timeout | null = null;

    const fetchLatestData = () => {
      console.log("开始获取数据...");

      getDpsInfos({
        devId: deviceId,
        gwId: deviceId,
      })
        .then(res => {
          console.log("获取设备数据:", res);

          // const dp133Item = res.find(item => item.dpId === 133);
          // let statusRaw;
          // if (dp133Item && dp133Item.value) {
          //   statusRaw = base64ToRaw(dp133Item.value);
          // } else {
          //   console.error("133值错误：未找到dpId=133的项或value值为空");
          //   // 可以根据需要设置statusRaw的默认值
          //   statusRaw = "650366036703680369036a036b036c036d036e036e036f0370037103720373037403750376037703780379037a037b037c037d03"; // 或其他默认值
          // }

          // const parsed = parseStatusString(statusRaw);
          // setViews(parsed);

          // console.log("本地显示状态：", parsed);

          var unitHex = "";
          if(res.find(item => item.dpId == 129).value === undefined){
            unitHex = "0100020003000400"; // 默认单位
          }
          else{
            unitHex = base64ToRaw(res.find(item => item.dpId == 129).value);
          }
          console.log("单位转换：", unitHex);

          const Tunit = unitHex.slice(2, 4);
          const Punit = unitHex.slice(6, 8);
          const Wunit = unitHex.slice(10, 12);
          const Runit = unitHex.slice(14, 16);

          const unitData = "01" + Tunit + "02" + Punit + "03" + Wunit + "04" + Runit;
          console.log("解析后的单位：", unitData);
          updateUnits(unitHex);

          const safeSetNumber = (dpId: number, setter: (val: number) => void, divide = 10) => {
            const item = res.find(i => i.dpId === dpId);
            if (item && item.value != null && !isNaN(Number(item.value))) {
              setter(Number(item.value) / divide);
            } else {
              console.warn(`dpId ${dpId} 数据无效，跳过赋值`);
            }
          };

          safeSetNumber(101, setIndoorTemperature);
          safeSetNumber(103, setOutdoortemperature);
          safeSetNumber(105, setOutdoortemperature1);
          safeSetNumber(107, setOutdoortemperature2);
          // setPtmp(Number(res.find(item => item.dpId == 123).value) / 10);
          // setOtmp(Number(res.find(item => item.dpId == 117).value) / 10);

          const heat = Number(res.find(item => item.dpId == 124).value) / 10;
          // if (heat > 60) setExhotnum("高");
          // else if (heat < 26) setExhotnum("低");
          // else setHotnum(heat);

          // const chill = Number(res.find(item => item.dpId == 125).value) / 10;
          // if (chill > 18) setExcoldnum("高");
          // else if (chill < -65) setExcoldnum("低");
          // else setColdnum(chill);

          // setinHg(Number(res.find(item => item.dpId == 109).value) / 10);
          // setDpData(Number(res.find(item => item.dpId == 110).value) / 10);
          // setgust(Number(res.find(item => item.dpId == 111).value) / 10);
          // setRainHour(Number(res.find(item => item.dpId == 113).value) / 100);
          // setRainDay(Number(res.find(item => item.dpId == 114).value) / 100);

          console.log(`✅ 全部数据打印：
            室内温度(${Tunit}): ${IndoorTemperature}
            室外温度1(${Tunit}): ${Outdoortemperature}
            室外温度2(${Tunit}): ${Outdoortemperature1}
            室外温度3(${Tunit}): ${Outdoortemperature2}
            体感温度(${Tunit}): ${ptmp}
            露点温度(${Tunit}): ${otmp}
            酷热指数(${Tunit})
            风寒指数(${Tunit})
            气压(${Punit}): ${inHg}
            风速(${Wunit}): ${dpData}
            阵风(${Wunit}): ${gust}
            一小时雨量(${Runit}): ${rainhour}
            一天雨量(${Runit}): ${rainday}`);
        })
        .catch(error => {
          console.log("数据获取失败：" + error);
        });
    };

    // 立即执行一次
    fetchLatestData();

    // 每10秒执行一次
    // intervalId = setInterval(fetchLatestData, 500);

    // 返回清理函数
    return () => {
      if (intervalId) clearInterval(intervalId);
      console.log("组件卸载或切换，停止刷新数据");
    };
  };


  // 页面加载时执行
  usePageEvent('onLoad', () => {
    console.log("基础加载")
    const cleanup = useFetchLatestData();
    return cleanup;
  });
  // 页面显示时执行
  useEffect(() => {
    console.log("基础加载")
    const cleanup = useFetchLatestData();
    return cleanup;
    }, []); // 当 receivedIds 变化时重新计算
  // 页面显示时执行
  usePageEvent('onShow', () => {
    const cleanup = useFetchLatestData();
    return cleanup;
  });

  //实时修改swiperData：
  useEffect(() => {
    console.log("触发swiperData修改")

    // 必须始终基于filteredData
    const baseData = filteredData;

    const updatedSwiperData = baseData.map(page => 
      page.map(item => {
        const no = item.no.toLowerCase();
        if (no === '69' || no === '6a') {
          return { ...item, time: ch_customized[2] ? ch_names[2] : Strings.getLang("outdoor2") };
        }
        if (no === '6b' || no === '6c') {
          return { ...item, time: ch_customized[3] ? ch_names[3] : Strings.getLang("outdoor3") };
        }
        return item;
      })
    );

    let resetSwiperData;
    if (savesortedNos.length === 0) {
      resetSwiperData = updatedSwiperData;
    } else {
      resetSwiperData = processSwiperDataWithStrictOrder(
        updatedSwiperData,
        savesortedNos
      );
    }
    console.log("1-2-3: 实时更新")
    setSwiperData(resetSwiperData);
  }, [
    filteredData, // ✅ 重点依赖
    ch_names,
    ch_customized,
    savesortedNos
  ]);



  //显示状态views解析方法：
  function parseStatusString(hexString) {
    const result = [];
    for (let i = 0; i < hexString.length; i += 4) {
      const code = hexString.slice(i, i + 2);  // 序号
      const status = hexString.slice(i + 2, i + 4);  // 状态
      result.push({ "no": code, "status": status });
    }
    return result;
  }
  //判断并修改单位的方法
  const updateUnits = (data: string) => {
    if (data.length !== 16) {
      console.error("数据格式错误，长度应为16位");
      return;
    }

    let temp = tempunit;
    let pre = preunit;
    let wind = windunit;
    let rain = rainunit;

    for (let i = 0; i < data.length; i += 4) {
      const key = data.substring(i, i + 2);
      const index = parseInt(data.substring(i + 2, i + 4), 16);

      if (unitMap[key] && unitMap[key][index] !== undefined) {
        switch (key) {
          case "01":
            temp = unitMap[key][index];
            break;
          case "02":
            pre = unitMap[key][index];
            break;
          case "03":
            wind = unitMap[key][index];
            break;
          case "04":
            rain = unitMap[key][index];
            break;
        }
      }
    }

    setTempunit(temp);
    setPreunit(pre);
    setWindunit(wind);
    setRainunit(rain);

    refreshAll({
      tempunit: temp,
      preunit: pre,
      windunit: wind,
      rainunit: rain
    });

  };

  //根据单位修改数据的方法
  const convertDataByUnit = (value: number, unitType: string, targetUnit: string): number => {
    // 单位标准化函数
    const normalizeUnit = (type: string, unit: string): string => {
        switch (type) {
            case "temperature":
                if (unit === "01" || unit === "℉") return "F"; // 统一华氏度标识
                return "C"; // 默认摄氏度
            case "pressure":
                if (unit === "01" || unit === "inHg") return "inHg";
                if (unit === "02" || unit === "mmHg") return "mmHg";
                return "hPa"; // 默认 hPa
            case "windSpeed":
                if (unit === "01" || unit === "MPH") return "MPH";
                if (unit === "02" || unit === "m/s") return "m/s";
                return "km/h"; // 默认 km/h
            case "rainfall":
                if (unit === "01" || unit === "INCH") return "INCH";
                return "mm"; // 默认 mm
            default:
                return unit; // 未知类型直接返回原单位
        }
    };

    const normalizedUnit = normalizeUnit(unitType, targetUnit);

    switch (unitType) {
        case "temperature":
            if (normalizedUnit === "F") return (value * 9 / 5) + 32; // 转换为华氏度
            return value; // 默认 ℃

        case "pressure":
            if (normalizedUnit === "inHg") return value * 0.02953; // hPa → inHg
            if (normalizedUnit === "mmHg") return value * 0.75006; // hPa → mmHg
            return value; // 默认 hPa

        case "windSpeed":
            if (normalizedUnit === "MPH") return value * 0.621371; // km/h → MPH
            if (normalizedUnit === "m/s") return value / 3.6; // km/h → m/s
            return value; // 默认 km/h

        case "rainfall":
            if (normalizedUnit === "INCH") return value * 0.03937; // mm → 英寸
            return value; // 默认 mm

        default:
            console.log(`未知的单位类型: ${unitType}
            传入的完整数据: { value: ${value}, unitType: "${unitType}", targetUnit: "${targetUnit}" }`);
            return value;
  }
};
  //获取定位：
  //申请权限:
  
  const { authorize } = ty;
  const getCurrentCity = () => {
    authorize({
      scope: 'scope.userLocation',
      success: () => {
        console.log('authorizeStatus success');
        map.getLocation({
          type: 'wgs84',
          altitude: true,
          isHighAccuracy: true,
          highAccuracyExpireTime: 5000,
          success: (location) => {
            console.log('当前城市名称:', location.cityName);
            setLocation(location.cityName);
          },
          fail: (error) => {
            console.error('获取定位失败:', error);
          },
        });
      },
      fail: (err) => {
        console.log('authorizeStatus fail', err);
      }
    });
  };

  useEffect(() => {
    getCurrentCity();
  }, []); 

  //获取本地设置缓存
  useEffect(() => {
    getStorage({
      key: 'settings',
      success: (res) => {
        console.log('设置缓存读取成功：', res);
      },
      fail: (err) => {
        console.error('读取失败', err);
      },
    });

    // getStorage({
    //   key: 'ch_names',
    //   success: (res) => {
    //     const cachedNames = JSON.parse(res.data || '[]');
    //     console.log('通道读取中：');
    //     if (Array.isArray(cachedNames) && cachedNames.length >= 4) {
    //       console.log('通道读取中1：');
    //       setch_names(cachedNames);
    //       setch_customized(cachedNames.map(name => !!name.trim()));
    //       setIndoorText(cachedNames[0]);
    //       setOutdoorText(cachedNames[1]);
    //       console.log('通道名称读取成功（本地缓存）：', cachedNames);
    //     }
    //   },
    //   fail: (err) => {
    //     console.warn('本地通道缓存不存在，使用默认值');
    //     setch_names(DEFAULT_CH_NAMES);
    //   },
    // });
  }, []); 
  usePageEvent('onShow', () => {
    getStorage({
      key: 'settings',
      success: (res) => {
        console.log('设置缓存读取成功：', res);
      },
      fail: (err) => {
        console.error('读取失败', err);
      },
    });
  });


  //设置本地缓存：
  usePageEvent('onHide', () => {
    console.log("页面销毁")
    setStorage({
      key: 'test0',
      data:JSON.stringify(swiperData),
      success: () => {
        console.log('页面销毁下发字符串');
      },
      fail: (err) => {
        console.error('存储失败', err);
      }
    });
  });

  useEffect(()=>{
    getStorage({
      key: 'test0',
      success: (res) => {
        console.log('页面销毁后缓存读取成功：', JSON.parse((res.data)));
      },
      fail: (err) => {
        console.error('读取失败', err);
      },
    });
  },[])

  usePageEvent('onshow', () => {
    getStorage({
      key: 'test0',
      success: (res) => {
        console.log('页面销毁后缓存读取成功：', res);
      },
      fail: (err) => {
        console.error('读取失败', err);
      },
    });
  });

  // 天气来源状态（只确定一次）
const [weatherSource, setWeatherSource] = useState<'local' | 'network' | null>(null);

// 天气数据
const [historyWeather, setHistoryWeather] = useState([]);

useEffect(() => {
  if (!deviceId) return;

  // 第一次判断来源并设置
  const fetchWeather = () => {
    getDpsInfos({ devId: deviceId, gwId: deviceId })
      .then(res => {
        try {
          const rawValue = base64ToRaw(res.find(item => item.dpId == 131)?.value || '');
          const lastTwoChars = rawValue.slice(-2);
          const binary = hexToBinary(lastTwoChars);
          const isLocalWeather = binary.length >= 7 && binary.slice(-7, -6) === "1";

          // 第一次确定天气来源（仅一次性）
          if (weatherSource === null) {
            setWeatherSource(isLocalWeather ? 'local' : 'network');
          }

          // 根据来源更新 todayweather
          if (isLocalWeather) {
            fetchLocalWeather(res);
          } else {
            fetchNetworkWeather();
          }
        } catch (error) {
          console.error("解析天气来源失败，默认使用网络数据：", error);
          if (weatherSource === null) setWeatherSource('network');
          fetchNetworkWeather();
        }
      })
      .catch(error => {
        console.log("获取DPS信息失败：" + error);
        if (weatherSource === null) setWeatherSource('network');
        fetchNetworkWeather();
      });
  };

  // 本地天气 todayweather（顶部）+ 网络历史
  const fetchLocalWeather = (res) => {
    const localWeatherValue = res.find(item => item.dpId == 138)?.value;
    if (!localWeatherValue) {
      console.warn("本地天气数据不存在，切换为网络天气");
      fetchNetworkWeather();
      return;
    }

    const newTodayWeather = getConditionNumByText(localWeatherValue);
    settodayweather(newTodayWeather); // ✅ 顶部天气为本地

    getWeathers({ devId: deviceId, dataRange: 5 })
      .then((response) => {
        const formattedData = formatWeatherData(response.weathers);
        
        setHistoryWeather(formattedData); // ✅ 历史天气使用网络
        settodayweatherTempMax((response.weathers[0].temp))
        // settodayweatherTempMin((response.weathers[0].tlow))
        
        console.log(("今日高低温："+response.weathers[0].thigh).toString()+"/"+(response.weathers[0].tlow).toString())
        
      })
      .catch(err => {
        console.error("获取历史天气失败：", err);
      });
  };

  // 网络天气 todayweather（顶部）+ 历史
  const fetchNetworkWeather = () => {
    console.log("天气数据来源：网络");
    getWeathers({ devId: deviceId, dataRange: 5 })
      .then((response) => {
        const formattedData = formatWeatherData(response.weathers);

        // 仅当来源为网络时更新 todayweather
        if (weatherSource === 'network') {
          settodayweather(response.weathers[0].conditionNum);
        }
        settodayweatherTempMax((response.weathers[0].temp))
        // settodayweatherTempMin((response.weathers[0].tlow))
        console.log("温度："+JSON.stringify(response.weathers[0].temp))
        console.log(("今日高低温："+response.weathers[0].thigh).toString()+"/"+(response.weathers[0].tlow).toString())
        setHistoryWeather(formattedData);
      })
      .catch((err) => {
        console.error("网络获取天气失败：", err);
      });
  };

  // 公共格式化方法
  const formatWeatherData = (weathers) => {
    return weathers.map((item, index) => {
      const [date] = item.sunRise.split(" ");
      const [year, month, day] = date.split("-");
      const formattedDate = index === 0 ? Strings.getLang('todayText') : `${month}/${day}`;
      return {
        date: formattedDate,
        thigh: item.thigh,
        tlow: item.tlow,
        conditionNum: item.conditionNum,
      };
    });
  };

  fetchWeather(); // 初始加载
  const intervalId = setInterval(fetchWeather, 10 * 1000); // 每10秒更新一次

  return () => clearInterval(intervalId); // 卸载时清除定时器
}, [deviceId, weatherSource]);

// 本地天气文案转编号
function getConditionNumByText(text) {
  const mapping = {
    sun: 120,
    sun_cloud: 129,
    cloud: 142,
    rain: 139,
    hardrain: 145,
    snow: 105,
    hardsnow: 124,
  };

  return mapping[text] || null;
}

  // 分割线
  //swiperData重排序方法
    function processSwiperDataWithStrictOrder(
      data: SwiperItem[][],
      noOrder: string[]
    ): SwiperItem[][] {
      if (!Array.isArray(data) || !Array.isArray(noOrder)) {
        throw new Error('Invalid arguments');
      }

      // 1. 扁平化
      const flatItems: SwiperItem[] = data.flat();

      // 2. 根据 no 去重，保留第一次出现的
      const uniqueMap = new Map<string, SwiperItem>();
      for (const item of flatItems) {
        if (!uniqueMap.has(item.no)) {
          uniqueMap.set(item.no, item);
        }
      }

      // 3. 只保留 noOrder 中的项
      const filteredItems: SwiperItem[] = [];
      for (const no of noOrder) {
        const found = uniqueMap.get(no);
        if (found) {
          filteredItems.push(found);
        }
      }

      // 4. 分组每4个一组
      const pageSize = 4;
      const pages: SwiperItem[][] = [];
      for (let i = 0; i < filteredItems.length; i += pageSize) {
        pages.push(filteredItems.slice(i, i + pageSize));
      }

      // 5. 补齐最后一组
      if (pages.length >= 2) {
        const lastPage = pages[pages.length - 1];
        if (lastPage.length < pageSize) {
          const prevPage = pages[pages.length - 2];
          const needed = pageSize - lastPage.length;
          const fillItems = prevPage.slice(-needed);
          pages[pages.length - 1] = [...fillItems, ...lastPage];
        }
      }

      return pages;
    }
    //交换方法：
    function reorderWithFixedPage2D(
      originData: any[][],
      indexA: number,
      indexB: number
    ): any[][] {
      const pageSize = 4;

      // 1. 扁平化
      const flatData = originData.flat();

      // 2. 越界检查
      if (
        indexA < 0 ||
        indexB < 0 ||
        indexA >= flatData.length ||
        indexB >= flatData.length
      ) {
        console.warn("索引超出范围");
        return originData;
      }

      // 3. 交换元素
      const newData = [...flatData];
      [newData[indexA], newData[indexB]] = [newData[indexB], newData[indexA]];

      // 4. 切分为每页4个
      const pages: any[][] = [];
      for (let i = 0; i < newData.length; i += pageSize) {
        pages.push(newData.slice(i, i + pageSize));
      }

      // 5. 修正最后一页不满情况
      const lastPage = pages[pages.length - 1];
      if (lastPage.length < pageSize && pages.length >= 2) {
        const prevPage = pages[pages.length - 2];
        const need = pageSize - lastPage.length;

        const borrowed = prevPage.splice(-need, need);
        lastPage.unshift(...borrowed);
      }

      console.log("最终排序后的swiperData:", pages);
      return pages;
    }
    
    //长按与点按事件判断变量：
    const timerRef = useRef<NodeJS.Timeout | null>(null);
    const isLongPress = useRef(false);
    
    const [modalVisible, setModalVisible] = useState(false);
    
    // 待排序数据
    const dataList = ['A', 'B', 'C', 'D'];
    // 当前已选择的排序结果
    const [sortedList, setSortedList] = useState<string[]>([]);
    //封装提取去重函数方法
    function extractNoTitle(data) {
      const result = [];
      const seen = new Set();

      data.forEach(page => {
        page.forEach(item => {
          if (!seen.has(item.no)) {
            result.push({
              title: item.title,
              no: item.no,
              icon: item.icon, // 加上icon
              time: item.time || '', // 加上time，防止undefined
            });
            seen.add(item.no);
          }
        });
      });

      return result;
    }
    
  // 室内外区域文本修改弹窗显示方法
  const isMounted = useRef(false); // 标记组件是否已完成初始化

  // fgx
  useEffect(() => {
    if (!isMounted.current) {
      isMounted.current = true;
      return;
    }
    
    // 准备要发送的数据 - 将未自定义的项设为空字符串
    const dataToSend = ch_names.map((name, index) => 
      ch_customized[index] ? name : ""
    );
    // setStorage({
    //   key: 'ch_names',
    //   data: JSON.stringify(ch_names),
    //   success: () => {
    //     console.log('通道名称缓存成功：',ch_names);
    //   },
    //   fail: (err) => {
    //     console.error('通道名称缓存失败', err);
    //   }
    // });
    // console.log('下发频道名称到设备:', dataToSend);
    // publishDps({
    //   deviceId,
    //   dps: { 139: JSON.stringify(ch_names) },
    //   mode: 1,
    //   pipelines: [0, 1, 2, 3, 4, 5, 6],
    //   options: {},
    //   success: (res) => {
    //     console.log("发送成功"+res)
    //   },
    //   fail: (error) => {
    //     console.log('发送到设备失败：', error);
    //   }
    // });
  }, [ch_names, ch_customized, deviceId]);

  //状态检查
  useEffect(() => {
    console.log("当前通道名称状态:", {
      ch_names,
      indoorText,
      outdoorText,
      swiperData: swiperData.map(page => 
        page.map(({no, time}) => ({no, time}))
      )
    });
  }, [ch_names, indoorText, outdoorText, swiperData]);

  //报警器检查：
  useEffect(() => {
    const fetchData = () => {
      getDpsInfos({
        devId: deviceId,
        gwId: deviceId,
      })
      .then(res => {
        const dp132Item = res.find(item => item.dpId == 132);
        console.log("报警状态：", dp132Item);

        const dp128Item = res.find(item => item.dpId == 128);
        const switcharr = processHexString(base64ToRaw(dp128Item.value));
        console.log("开关状态：", switcharr);
        setAlertSwitchs(switcharr); // 直接存入提取的开关数组
        const dp133Item = res.find(item => item.dpId === 133);
        let statusRaw = "";
        if (dp133Item && dp133Item.value) {
            statusRaw = base64ToRaw(dp133Item.value);
        } else {
            console.error("133值错误：未找到dpId=133的项或value值为空");
            statusRaw = "650366036703680369036a036b036c036d036e036e036f0370037103720373037403750376037703780379037a037b037c037d03";
        }

        // 检查某个 dpId 的状态是否正常（00=正常，其他=异常）
        const isStatusNormal = (dpId: string): boolean => {
            // 转换为小写，确保匹配（statusRaw 中的 dpId 可能是小写）
            const targetDpId = dpId.toLowerCase();
            const index = statusRaw.indexOf(targetDpId);
            
            // 如果 dpId 不在 statusRaw 中，默认允许赋值
            if (index === -1) return true;
            
            // 取出 dpId 后面的 2 位状态码（例如 "6503" 中的 "03"）
            const status = statusRaw.substring(index + targetDpId.length, index + targetDpId.length + 2);
            
            // 状态码为 "00" 才允许赋值，否则视为异常
            return status === "00";
        };

        if (dp132Item) {
            const decimalValue = Number(dp132Item.value);
            const binaryStr = decimalValue.toString(2); // 获取完整二进制字符串
            console.log("报警状态：二进制表示:", binaryStr);
            
            // 反转二进制字符串（bit0是最低位）
            const bits = binaryStr.split('').reverse();

            // 报警显示控制（兼容位数不足的情况）
            const handleControl = (
                key: string,          // dpId（例如 "65"）
                setUp: (val: boolean) => void,
                setDown: (val: boolean) => void,
                bitUpIndex: number,    // 上升报警对应的 bit 位
                bitDownIndex: number   // 下降报警对应的 bit 位
            ) => {
                // 先检查该 dpId 是否处于正常状态
                const isNormal = isStatusNormal(key);
                
                if (!isNormal) {
                    // 如果状态异常，直接设为 false，不进行赋值
                    setUp(false);
                    setDown(false);
                    return;
                }
                
                // 状态正常，继续原来的逻辑
                if (switcharr.some(item => item.key === key && item.value === '03')) {
                    setUp(bitUpIndex < bits.length ? !!parseInt(bits[bitUpIndex], 10) : false);
                    setDown(bitDownIndex < bits.length ? !!parseInt(bits[bitDownIndex], 10) : false);
                } else {
                    setUp(false);
                    setDown(false);
                }
            };

            // 温度报警显示控制（bit0-7保持不变）
            handleControl('65', setIndoorShowUp, setIndoorShowDown, 0, 1);      // bit0-1
            handleControl('67', setOutdoor1ShowUp, setOutdoor1ShowDown, 2, 3);  // bit2-3
            handleControl('69', setOutdoor2ShowUp, setOutdoor2ShowDown, 4, 5);  // bit4-5
            handleControl('6b', setOutdoor3ShowUp, setOutdoor3ShowDown, 6, 7);  // bit6-7

            // 新增的3位数据（bit8-10）
            const newBit8 = bits[8] === '1';
            const newBit9 = bits[9] === '1';
            const newBit10 = bits[10] === '1';
            console.log("新增3位数据:", {
                bit8: newBit8,
                bit9: newBit9,
                bit10: newBit10
            });

            // 湿度报警显示控制（索引后移3位）
            handleControl('66', setIndoorHumidityShowUp, setIndoorHumidityShowDown, 11, 12);       // 原8-9 → 11-12
            handleControl('68', setOutdoor1HumidityShowUp, setOutdoor1HumidityShowDown, 13, 14);   // 原10-11 → 13-14
            handleControl('6a', setOutdoor2HumidityShowUp, setOutdoor2HumidityShowDown, 15, 16);   // 原12-13 → 15-16
            handleControl('6c', setOutdoor3HumidityShowUp, setOutdoor3HumidityShowDown, 17, 18);   // 原14-15 → 17-18

            console.log("报警状态解析结果:", {
                // 温度（不变）
                indoorShowUp: bits[0] === '1',
                indoorShowDown: bits[1] === '1',
                outdoor1ShowUp: bits[2] === '1',
                outdoor1ShowDown: bits[3] === '1',
                outdoor2ShowUp: bits[4] === '1',
                outdoor2ShowDown: bits[5] === '1',
                outdoor3ShowUp: bits[6] === '1',
                outdoor3ShowDown: bits[7] === '1',

                // 新增的3位
                newBit8: newBit8,
                newBit9: newBit9,
                newBit10: newBit10,

                // 湿度（索引后移3位）
                indoorHumidityShowUp: bits[11] === '1',
                indoorHumidityShowDown: bits[12] === '1',
                outdoor1HumidityShowUp: bits[13] === '1',
                outdoor1HumidityShowDown: bits[14] === '1',
                outdoor2HumidityShowUp: bits[15] === '1',
                outdoor2HumidityShowDown: bits[16] === '1',
                outdoor3HumidityShowUp: bits[17] === '1',
                outdoor3HumidityShowDown: bits[18] === '1',
            });
        }
    })
      .catch(error => {
        console.error('获取数据失败:', error);
      });
    };

    // 立即执行一次
    fetchData();
    
    // 设置定时器，每隔10秒执行一次
    const intervalId = setInterval(fetchData, 500);

    // 清除定时器的清理函数
    return () => {
      clearInterval(intervalId);
    };
  }, [deviceId]); // 依赖 deviceId

  //报警器开关数据解析方法：
  function processHexString(hexString: string): Array<{key: string, value: string}> {
    // 1. 按每8个字符分割字符串
    const groups = hexString.match(/.{8}/g) || [];
    
    // 2. 处理每个8位组，取前4位并分割键值
    const result = groups.map(group => {
      const first4Chars = group.slice(0, 4); // 取前4位
      return {
        key: first4Chars.slice(0, 2),       // 前2位作为键
        value: first4Chars.slice(2, 4)      // 后2位作为值
      };
    });

    return result;
  }


  async function refreshAll(unitOverride?: {
    tempunit: string;
    preunit: string;
    windunit: string;
    rainunit: string;
  }) {
    if (refreshingRef.current) {
      console.log("🔒 refreshAll skipped (still running)");
      return;
    }

    refreshingRef.current = true;

    try {
      const units = unitOverride || { tempunit, preunit, windunit, rainunit };
      const origin = buildSwiperData(units);
      setOriginSwiperData(origin);

      if (latestMissingNosRef.current.length > 0) {
        refreshFilteredSwiperData(origin, latestMissingNosRef.current);
      } else {
        setFilteredData(origin);
        setSwiperData(origin);
        setLatestData(origin);
      }
    } finally {
      refreshingRef.current = false;
    }

    console.log("🌟 refreshAll执行", {
      Outdoortemperature1,
      Outdoortemperature2,
      inHg,
      dpData
    });
  }

  //安全赋值方法：
  function safeAssignNumber(
    value: string | number | undefined | null,
    setter: (v: number) => void,
    transform: (v: number) => number = v => v
  ) {
    const num = Number(value);
    if (value !== undefined && value !== null && !Number.isNaN(num)) {
      setter(transform(num));
    } else {
      console.log('跳过无效数值赋值:', value);
    }
  }

  function safeAssignString(
    value: string | undefined | null,
    setter: (v: string) => void,
    transform: (v: string) => string = v => v
  ) {
    if (value !== undefined && value !== null && value !== '') {
      setter(transform(value));
    } else {
      console.log('跳过无效字符串赋值:', value);
    }
  }

  function getSafeConvertedValue(
    no: string,
    value: number | string | undefined,
    type: string,
    unit: string,
    options?: {
      overrideWhenNotNN?: string; // 如 exhotnum 或 excoldnum
    }
  ): string | number {
    const key = no.toLowerCase();
    console.log(`获取值:`, no, value);

    // 👉 优先判断是否有 override 值（非 "NN.N" 时使用 override 值）
    if (options?.overrideWhenNotNN && options.overrideWhenNotNN !== 'NN.N') {
      return options.overrideWhenNotNN;
    }

    const isValid = (val: any): boolean => {
      if (val === undefined || val === null) return false;
      if (typeof val === 'string' && val.trim() === '') return false;
      return true;
    };

    if (isValid(value)) {
      let finalValue;

      if (typeof value === 'number' || !Number.isNaN(Number(value))) {
        const numValue = Number(value);
        const converted = convertDataByUnit(numValue, type, unit);
        finalValue = getValueWithStatus(no, converted);
      } else {
        finalValue = getValueWithStatus(no, value);
      }

      lastValidValuesRef.current[key] = finalValue;
      return finalValue;
    }

    if (lastValidValuesRef.current[key] !== undefined) {
      return lastValidValuesRef.current[key];
    }

    return '--';
  }

  useEffect(() => {
    const info = getSystemInfoSync();
    console.log("高度获取:",info.windowHeight) // 实际设备窗口高度
  }, []);


  const scrolldata = [
    {
      title: Strings.getLang('pressure'),
      icon: require('@/pages/assets/pressure.png'),
      value: getSafeConvertedValue('6d', inHg, 'pressure', preunit),
      unit: preunit,
      time: '00',
      no: '6d'
    },
    {
      title: Strings.getLang('windDirection'),
      icon: require('@/pages/assets/wd.png'),
      value: getSafeConvertedValue('70', windDirection, 'text', ''),
      unit: '',
      time: '00',
      no: '70'
    },
    {
      title: Strings.getLang('windSpeed'),
      icon: require('@/pages/assets/windspeed.png'),
      value: getSafeConvertedValue('6e', dpData, 'windSpeed', windunit),
      unit: windunit,
      time: '00',
      no: '6e'
    },
    {
      title: Strings.getLang('gust'),
      icon: require('@/pages/assets/gust.png'),
      value: getSafeConvertedValue('6f', gust, 'windSpeed', windunit),
      unit: windunit,
      time: '00',
      no: '6f'
    },
    {
      title: Strings.getLang('rainfall'),
      icon: require('@/pages/assets/hourRain.png'),
      value: getSafeConvertedValue('71', rainhour, 'rainfall', rainunit),
      unit: rainunit,
      time: Strings.getLang('oneHour'),
      no: '71'
    },
    {
      title: Strings.getLang('rainfall'),
      icon: require('@/pages/assets/dayRain.png'),
      value: getSafeConvertedValue('72', rainday, 'rainfall', rainunit),
      unit: rainunit,
      time: Strings.getLang('todayText'),
      no: '72'
    },
    {
      title: Strings.getLang('uvIndex'),
      icon: require('@/pages/assets/UVindex.png'),
      value: getSafeConvertedValue('73', light, 'uv', ''),
      unit: '',
      time: '00',
      no: '73'
    },
    {
      title: Strings.getLang('solarRadiation'),
      icon: require('@/pages/assets/sunlight.png'),
      value: getSafeConvertedValue('74', sun, 'light', ''),
      unit: 'Klux',
      time: '00',
      no: '74'
    },
    {
      title: Strings.getLang('dewPoint'),
      icon: require('@/pages/assets/dewpoint.png'),
      value: getSafeConvertedValue('75', otmp, 'temperature', tempunit),
      unit: tempunit,
      time: '00',
      no: '75'
    },
    {
      title: Strings.getLang('feelsLike'),
      icon: require('@/pages/assets/feellikes.png'),
      value: getSafeConvertedValue('7b', ptmp, 'temperature', tempunit),
      unit: tempunit,
      time: '00',
      no: '7b'
    },
    {
      title: Strings.getLang('heatIndex'),
      icon: require('@/pages/assets/heatindex.png'),
      value: getSafeConvertedValue('7c', hotnum, 'temperature', tempunit),
      unit: tempunit,
      time: '00',
      no: '7c',
    },
    {
      title: Strings.getLang('windChill'),
      icon: require('@/pages/assets/windchill.png'),
      value: getSafeConvertedValue('7d', coldnum, 'temperature', tempunit),
      unit: tempunit,
      time: '00',
      no: '7d',
    },
    {
      title: Strings.getLang("temper"),
      icon: require('@/pages/assets/rizhaosa.png'),
      value: getSafeConvertedValue('67', Outdoortemperature, 'temperature', tempunit),
      unit: tempunit,
      time: Strings.getLang("outdoor1"),
      no: '67',
      img0: battery2
    },
    {
      title: Strings.getLang('humidity'),
      icon: require('@/pages/assets/shuidiyou.png'),
      value: getSafeConvertedValue('68', Outdoorhumidity, 'humidity', '%'),
      unit: '%',
      time: Strings.getLang("outdoor1"),
      no: '68',
      img0: battery2
    },
    {
      title: Strings.getLang("temper"),
      icon: require('@/pages/assets/rizhaosa.png'),
      value: getSafeConvertedValue('69', Outdoortemperature1, 'temperature', tempunit),
      unit: tempunit,
      time: Strings.getLang("outdoor2"),
      no: '69',
      img0: battery3
    },
    {
      title: Strings.getLang('humidity'),
      icon: require('@/pages/assets/shuidiyou.png'),
      value: getSafeConvertedValue('6a', Outdoorhumidity1, 'humidity', '%'),
      unit: '%',
      time: Strings.getLang("outdoor2"),
      no: '6a'
    },
    {
      title: Strings.getLang("temper"),
      icon: require('@/pages/assets/temp2.png'),
      value: getSafeConvertedValue('6b', Outdoortemperature2, 'temperature', tempunit),
      unit: tempunit,
      time: Strings.getLang("outdoor3"),
      no: '6b',
      img0: battery4
    },
    {
      title: Strings.getLang('humidity'),
      icon: require('@/pages/assets/shuidiyou.png'),
      value: getSafeConvertedValue('6c', Outdoorhumidity2, 'humidity', '%'),
      unit: '%',
      time: Strings.getLang("outdoor3"),
      no: '6c'
    }
  ]

  //数组过滤方法
  function filterScrolldata(noArray) {
    // 将 noArray 转换为小写
    const lowerCaseNoArray = noArray.map(no => no.toLowerCase());

    // 使用 filter() 方法过滤掉 no 属性在 noArray 中的对象（忽略大小写）
    return scrolldata.filter(item => !lowerCaseNoArray.includes(item.no.toLowerCase()));
  }

  const visibleCount = 4; // 可视卡片数量
  const fixedCardWidthRpx = 150; // 固定卡片宽度，单位 rpx
  const [cardWidth, setCardWidth] = useState(fixedCardWidthRpx);
  const [gapRpx, setGapRpx] = useState(0);
  const [sideMargin, setSideMargin] = useState(0);

  useEffect(() => {
    const { windowWidth } = getSystemInfoSync();
    const pxToRpx = 750 / windowWidth;

    // 固定卡片宽度换算成 px
    const fixedCardWidthPx = fixedCardWidthRpx / pxToRpx;

    // 总屏幕宽度 px
    const totalScreenPx = windowWidth;

    // 计算间距和边距 px（visibleCount + 1 为间距数，间距包括两边边距）
    const totalGapPx = totalScreenPx - fixedCardWidthPx * visibleCount;
    const gapPx = totalGapPx / (visibleCount + 1);

    // 转 rpx
    setCardWidth(fixedCardWidthRpx);
    setGapRpx(gapPx * pxToRpx);
    setSideMargin(gapPx * pxToRpx);

    console.log("屏幕宽度：",totalScreenPx)
  }, []);

  // 计算滚动容器总宽度 rpx
  const totalWidthRpx =
    cardWidth * scrolldata.length +
    gapRpx * (scrolldata.length - 1) +
    sideMargin * 2;
  console.log("容器宽度：",totalWidthRpx)
  return (
    <>
      <View className={Styles.v1} style={{
        position: 'relative',
        width: '100%',
        height: '1086rpx',
        backgroundImage: `url(${require('@/pages/assets/BG4.png')})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        // pointerEvents: 'none', // 确保点击事件穿透到下面的元
      }}>
        <view style={{
          marginTop:"60rpx",
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          zIndex: 2
        }}>
          {/* Other content can go here */}
        <View className={Styles.v2}>
          {/* <image
            src={require('@/pages/assets/ic_back.png')}
            className={Styles.icon}
            onClick={back}
          /> */}
          <Text className={Styles.v2text}>{devName}</Text>
        </View>
        {/* 定位 */}
        <view style={{
          display: "inline-flex",
          alignItems: "center",
          backgroundColor: "#ECF3FE",
          borderRadius: "42rpx",
          padding: "0 24rpx",
          height: "56rpx",
          marginLeft: "30rpx",
          marginTop: "20rpx",
        }}>
          <image
            src={require('@/pages/assets/asdw.png')}
            style={{
              width: "32rpx",
              height: "32rpx",
              marginRight: "12rpx",          // ✅ 图标与文字的间距
              flexShrink: 0
            }}
          />
          <text style={{
            fontSize: "28rpx",
            color: "#596064",
            whiteSpace: "nowrap",            // ✅ 防止换行
            lineHeight: "32rpx"
          }}>
            {Location}
          </text>
        </view>
        {/* 定位、风向与风速 */}
        <View className={Styles.vv} style={{marginTop:"0%"}}>
          {/* <View className={Styles.leftView}> */}
            {/* 待移植部分 */}
            {/* <View className={Styles.v4}>
              
              {(() => {
                switch (windDirection) {
                  case 'N':
                    return <image src={require('@/pages/assets/image0.png')} className={Styles.icon} />;
                  case 'NNE':
                    return <image src={require('@/pages/assets/image1.png')} className={Styles.icon} />;
                  case 'NE':
                    return <image src={require('@/pages/assets/image2.png')} className={Styles.icon} />;
                  case 'ENE':
                    return <image src={require('@/pages/assets/image3.png')} className={Styles.icon} />;

                  case 'E':
                    return <image src={require('@/pages/assets/image4.png')} className={Styles.icon} />;

                  case 'ESE':
                    return <image src={require('@/pages/assets/image5.png')} className={Styles.icon} />;

                  case 'SE':
                    return <image src={require('@/pages/assets/image6.png')} className={Styles.icon} />;

                  case 'SSE':
                    return <image src={require('@/pages/assets/image7.png')} className={Styles.icon} />;
                  case 'S':
                    return <image src={require('@/pages/assets/image8.png')} className={Styles.icon} />;
                  case 'SSW':
                    return <image src={require('@/pages/assets/image9.png')} className={Styles.icon} />;
                  case 'SW':
                    return <image src={require('@/pages/assets/image10.png')} className={Styles.icon} />;
                  case 'WSW':
                    return <image src={require('@/pages/assets/image11.png')} className={Styles.icon} />;
                  case 'W':
                    return <image src={require('@/pages/assets/image12.png')} className={Styles.icon} />;
                  case 'WNW':
                    return <image src={require('@/pages/assets/image13.png')} className={Styles.icon} />;
                  case 'NW':
                    return <image src={require('@/pages/assets/image14.png')} className={Styles.icon} />;
                  case 'NNW':
                    return <image src={require('@/pages/assets/image15.png')} className={Styles.icon} />;
                  default:
                    return <image src={require('@/pages/assets/image0.png')} className={Styles.icon} />;
                }
              })()}
              <Text className={Styles.text1}> {windDirection}</Text>
            </View> */}
            {/* <View className={Styles.v5} style={{marginTop:"-20rpx"}}>
              
              <View className={Styles.v6}>
                <image src={require('@/pages/assets/fengsu.png')} className={Styles.icon1} />
                <Text className={Styles.text2}>风速</Text>
                <Text style={{color:'white', marginLeft:"10rpx",marginTop:"10rpx"}}>{getValueWithStatus('6e', dpData)}</Text>
                <Text className={Styles.text4}>{windunit}</Text>
              </View>
              
              <View className={Styles.v6}>
                <image src={require('@/pages/assets/fengxiang.png')} className={Styles.icon1} />
                <Text className={Styles.text2}>阵风 </Text>
                <Text style={{color:'white', marginLeft:"10rpx",marginTop:"10rpx"}}>{getValueWithStatus('6f', gust)}</Text>
                <Text className={Styles.text4}>{windunit}</Text>
              </View>
            </View> */}
          {/* </View> */}



              <View className={Styles.rightView} style={{width:"100%",marginTop:"0rpx",overflow: 'hidden',position: 'relative'}}> 
                {/* 天气 */}
                <view style={{display:'flex',flexDirection:"row",flexShrink: 1,minWidth: 0}}>
                  
                  <View className={Styles.v5} style={{marginLeft:"20rpx"}}>
                    
                  <view>
                    {(() => {
                      const code = parseInt(todayweather);
                      const imageSize = { width: '200rpx', height: '200rpx' };
                      
                      const weatherImages = {
                        101: require('@/pages/assets/heavy_rain.png'),
                        102: require('@/pages/assets/thunderstorm.png'),
                        103: require('@/pages/assets/sandstorm.png'),
                        104: require('@/pages/assets/light_snow.png'),
                        105: require('@/pages/assets/light_snow.png'),
                        106: require('@/pages/assets/fog.png'),
                        107: require('@/pages/assets/rainstorm.png'),
                        108: require('@/pages/assets/shower.png'),
                        109: require('@/pages/assets/haze.png'),
                        110: require('@/pages/assets/lightning.png'),
                        111: require('@/pages/assets/light_shower.png'),
                        112: require('@/pages/assets/moderate_rain.png'),
                        113: require('@/pages/assets/sleet.png'),
                        114: require('@/pages/assets/sandstorm.png'),
                        115: require('@/pages/assets/hail.png'),
                        116: require('@/pages/assets/sandstorm.png'),
                        117: require('@/pages/assets/sandstorm.png'),
                        118: require('@/pages/assets/moderate_rain.png'),
                        119: require('@/pages/assets/few_clouds.png'),
                        120: require('@/pages/assets/sunny.png'),
                        121: require('@/pages/assets/fog.png'),
                        122: require('@/pages/assets/shower.png'),
                        123: require('@/pages/assets/shower.png'),
                        124: require('@/pages/assets/heavy_snow.png'),
                        125: require('@/pages/assets/rainstorm.png'),
                        126: require('@/pages/assets/snowstorm.png'),
                        127: require('@/pages/assets/hail.png'),
                        128: require('@/pages/assets/moderate_snow.png'),
                        129: require('@/pages/assets/few_clouds.png'),
                        130: require('@/pages/assets/light_snow_shower.png'),
                        131: require('@/pages/assets/moderate_snow.png'),
                        132: require('@/pages/assets/overcast.png'),
                        133: require('@/pages/assets/hail.png'),
                        134: require('@/pages/assets/rainstorm.png'),
                        136: require('@/pages/assets/thundershower.png'),
                        137: require('@/pages/assets/sleet.png'),
                        138: require('@/pages/assets/snow_shower.png'),
                        139: require('@/pages/assets/light_rain.png'),
                        140: require('@/pages/assets/haze.png'),
                        141: require('@/pages/assets/moderate_rain.png'),
                        142: require('@/pages/assets/cloud.png'),
                        143: require('@/pages/assets/thundershower.png'),
                        144: require('@/pages/assets/moderate_rain.png'),
                        145: require('@/pages/assets/heavy_rain.png'),
                        146: require('@/pages/assets/sunny.png'),
                        default: require('@/pages/assets/sunny.png')
                      };

                      return (
                        <Image 
                          src={weatherImages[code] || weatherImages.default} 
                          width="200rpx" 
                          height="200rpx" 
                        />
                      );
                    })()}
                  </view>
                  <view style={{
                  width: "230rpx",
                  // background: "#FF00FF",
                  color: "#FFFFFF",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textAlign:"center",
                  fontSize: (() => {
                    const code = parseInt(todayweather);
                    const weatherMap = {
                      101: "heavy rain", 102: "thunderstorm", 103: "sandstorm", 104: "light snow",
                      105: "snowstorm", 106: "fog", 107: "rainstorm", 108: "shower", 109: "haze",
                      110: "lightning", 111: "light shower", 112: "moderate rain", 113: "sleet",
                      114: "sandstorm", 115: "hail", 116: "sandstorm", 117: "sandstorm",
                      118: "moderate rain", 119: "few clouds", 120: "sunny", 121: "fog",
                      122: "shower", 123: "shower", 124: "heavy snow", 125: "rainstorm",
                      126: "snowstorm", 127: "hail", 128: "moderate snow", 129: "few clouds",
                      130: "light snow shower", 131: "moderate snow", 132: "overcast",
                      133: "hail", 134: "rainstorm", 136: "thundershower", 137: "sleet",
                      138: "snow shower", 139: "light rain", 140: "haze", 141: "moderate rain",
                      142: "cloud", 143: "thundershower", 144: "moderate rain", 145: "heavy rain",
                      146: "sunny"
                    };
                    const text = weatherMap[code] || "sunny";
                    const len = text.length;
                    if (len <= 10) return "32rpx";
                    if (len <= 14) return "28rpx";
                    return "24rpx";
                  })()
                }}>
                  {(() => {
                    const code = parseInt(todayweather);
                    const weatherMap = {
                      101: Strings.getLang("W101"),
                      102: Strings.getLang("W102"),
                      103: Strings.getLang("W103"),
                      104: Strings.getLang("W104"),
                      105: Strings.getLang("W105"),
                      106: Strings.getLang("W106"),
                      107: Strings.getLang("W107"),
                      108: Strings.getLang("W108"),
                      109: Strings.getLang("W109"),
                      110: Strings.getLang("W110"),
                      111: Strings.getLang("W111"),
                      112: Strings.getLang("W112"),
                      113: Strings.getLang("W113"),
                      114: Strings.getLang("W114"),
                      115: Strings.getLang("W115"),
                      116: Strings.getLang("W116"),
                      117: Strings.getLang("W117"),
                      118: Strings.getLang("W118"),
                      119: Strings.getLang("W119"),
                      120: Strings.getLang("W120"),
                      121: Strings.getLang("W121"),
                      122: Strings.getLang("W122"),
                      123: Strings.getLang("W123"),
                      124: Strings.getLang("W124"),
                      125: Strings.getLang("W125"),
                      126: Strings.getLang("W126"),
                      127: Strings.getLang("W127"),
                      128: Strings.getLang("W128"),
                      129: Strings.getLang("W129"),
                      130: Strings.getLang("W130"),
                      131: Strings.getLang("W131"),
                      132: Strings.getLang("W132"),
                      133: Strings.getLang("W133"),
                      134: Strings.getLang("W134"),
                      136: Strings.getLang("W136"),
                      137: Strings.getLang("W137"),
                      138: Strings.getLang("W138"),
                      139: Strings.getLang("W139"),
                      140: Strings.getLang("W140"),
                      141: Strings.getLang("W141"),
                      142: Strings.getLang("W142"),
                      143: Strings.getLang("W143"),
                      144: Strings.getLang("W144"),
                      145: Strings.getLang("W145"),
                      146: Strings.getLang("W146"),
                    };
                    return weatherMap[code] || "sunny";
                  })()}
                  </view>
                </View>
                  
                {/* 今日天气对应温度 */}
                <view style={{ display:"flex",flexDirection:"row",alignItems:"center",fontSize:"56rpx",height:"60rpx", width: '180rpx', color:"white", flexShrink: 1, minWidth: 0}}>
                  <view>
                    {tempunit === "℉" 
                      ? `${Math.round(todayweatherTempMax * 9/5 + 32)} `
                      : `${todayweatherTempMax} `}
                  </view>
                  <view style={{fontSize:"40rpx", marginLeft:"5rpx"}}>
                    {tempunit === "℉" ? `℉ `: `℃ `}
                  </view>
                </view>

                </view>
                {/* 历史天气 */}
                <View style={{
                  position: 'absolute',
                  right: '4%', // 固定右边距 10rpx
                  top: 0, // 顶部对齐
                  color: "#FFFFFF",
                  // background: 'rgba(0,0,0,0.5)', // 可选：加半透明背景，避免文字看不清
                  zIndex: 1, // 确保历史天气在上层
                }}>
                {/* <View style={{ height: "auto" }}>
                  {items.map((item, index) => (
                    <View
                      key={index}
                      style={{
                        display: 'flex',
                        flexDirection: 'row',
                        alignItems: 'center',
                        height: '40rpx',
                        marginBottom: '5rpx', // 👈 添加垂直间距
                      }}
                    >
                      <Text style={{ width: '100rpx', fontSize: '28rpx' }}>{item.time}</Text>
                      
                      <Text style={{ fontSize: '28rpx' }}>{item.text}</Text>
                      <Text style={{ fontSize: '20rpx', marginLeft: "5rpx" }}>{unit === "01000200" ? "℃" : "℉"}</Text>
                    </View>
                  ))}
                </View> */}
                <View style={{ height: "auto" }}>
                  {historyWeather.map((item, index) => (
                    <View
                      key={index}
                      style={{
                        display: 'flex',
                        flexDirection: 'row',
                        alignItems: 'center',
                        height: '50rpx',
                        marginBottom: '5rpx',
                      }}
                    >
                      <Text style={{ width: '78rpx', fontSize: '32rpx', marginRight:"20rpx"}}>{item.date}</Text>
                      {/* 根据温度判断图标，比如简单写死或加判断 */}
                      {(() => {
                        const code = parseInt(item.conditionNum);
                        if (code === 101) {
                          return <Image src={require('@/pages/assets/heavy_rain.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 102) {
                          return <Image src={require('@/pages/assets/thunderstorm.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 103) {
                          return <Image src={require('@/pages/assets/sandstorm.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 104) {
                          return <Image src={require('@/pages/assets/light_snow.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 105) {
                          return <Image src={require('@/pages/assets/light_snow.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 106) {
                          return <Image src={require('@/pages/assets/fog.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 107) {
                          return <Image src={require('@/pages/assets/rainstorm.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 108) {
                          return <Image src={require('@/pages/assets/shower.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 109) {
                          return <Image src={require('@/pages/assets/haze.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 110) {
                          return <Image src={require('@/pages/assets/lightning.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 111) {
                          return <Image src={require('@/pages/assets/light_shower.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 112) {
                          return <Image src={require('@/pages/assets/moderate_rain.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 113) {
                          return <Image src={require('@/pages/assets/sleet.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 114) {
                          return <Image src={require('@/pages/assets/sandstorm.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 115) {
                          return <Image src={require('@/pages/assets/hail.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 116) {
                          return <Image src={require('@/pages/assets/sandstorm.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 117) {
                          return <Image src={require('@/pages/assets/sandstorm.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 118) {
                          return <Image src={require('@/pages/assets/moderate_rain.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 119) {
                          return <Image src={require('@/pages/assets/few_clouds.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 120) {
                          return <Image src={require('@/pages/assets/sunny.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 121) {
                          return <Image src={require('@/pages/assets/fog.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 122) {
                          return <Image src={require('@/pages/assets/shower.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 123) {
                          return <Image src={require('@/pages/assets/shower.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 124) {
                          return <Image src={require('@/pages/assets/heavy_snow.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 125) {
                          return <Image src={require('@/pages/assets/rainstorm.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 126) {
                          return <Image src={require('@/pages/assets/snowstorm.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 127) {
                          return <Image src={require('@/pages/assets/hail.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 128) {
                          return <Image src={require('@/pages/assets/moderate_snow.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 129) {
                          return <Image src={require('@/pages/assets/few_clouds.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 130) {
                          return <Image src={require('@/pages/assets/light_snow_shower.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 131) {
                          return <Image src={require('@/pages/assets/moderate_snow.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 132) {
                          return <Image src={require('@/pages/assets/overcast.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 133) {
                          return <Image src={require('@/pages/assets/hail.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 134) {
                          return <Image src={require('@/pages/assets/rainstorm.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 136) {
                          return <Image src={require('@/pages/assets/thundershower.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 137) {
                          return <Image src={require('@/pages/assets/sleet.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 138) {
                          return <Image src={require('@/pages/assets/snow_shower.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 139) {
                          return <Image src={require('@/pages/assets/light_rain.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 140) {
                          return <Image src={require('@/pages/assets/haze.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 141) {
                          return <Image src={require('@/pages/assets/moderate_rain.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 142) {
                          return <Image src={require('@/pages/assets/cloud.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 143) {
                          return <Image src={require('@/pages/assets/thundershower.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 144) {
                          return <Image src={require('@/pages/assets/moderate_rain.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 145) {
                          return <Image src={require('@/pages/assets/heavy_rain.png')} width="50rpx" height="50rpx" />;
                        } else if (code === 146) {
                          return <Image src={require('@/pages/assets/sunny.png')} width="50rpx" height="50rpx" />;
                        } else {
                          return <Image src={require('@/pages/assets/sunny.png')} width="50rpx" height="50rpx" />;
                        }
                      })()}
                      <Text style={{ fontSize: '32rpx', marginLeft:'15rpx'}}>
                        {tempunit === "℃"
                          ? `${Math.round(item.thigh)} / ${Math.round(item.tlow)}`
                          : `${Math.round(Number(item.thigh) * 1.8 + 32)} / ${Math.round(Number(item.tlow) * 1.8 + 32)}`
                        }
                      </Text>
                      <Text style={{ fontSize: '24rpx', marginLeft: "5rpx" }}>
                        {/* {unit === "01000200" ? "℃" : "℉"} */}
                        {tempunit}
                      </Text>
                    </View>
                  ))}
                </View>
                </View>

                {/* <View className={Styles.v5}>
                  <Text className={Styles.text2}>阵风 </Text>
                  <View className={Styles.v6}>
                    <image src={require('@/pages/assets/fengxiang.png')} className={Styles.icon1} />
                    <Text className={Styles.text3}>{gust}</Text>
                    <Text className={Styles.text4}>km/h</Text>
                  </View>
                </View> */}


              </View>



        </View>

        <view style={{
          // backgroundImage: `url(${require('@/pages/assets/BG4.png')})`,
          backgroundSize: '100%', // 宽度100%，高度自适应
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'top center', // 顶部对齐（可选）
          width: '100%',
          // aspectRatio: '16/9', // ⭐️ 关键：设为图片原始比例（根据实际图片调整）
          // background:"red",
        }}>
          <view className={Styles.vv1}>
            <view className={Styles.vv11} style={{ marginTop: "40rpx", width: "100%" }}>
              {/* 室内标题 + 电池图标 同一行 */}
              <view style={{ 
                  display: "flex", 
                  flexDirection: "row", 
                  justifyContent: "center", 
                  alignItems: "center"   // 关键：上下居中 
              }}>
                <Text className={Styles.text5} style={{ marginRight: "12rpx" }}>
                  {Strings.getLang("outdoor")}
                </Text>

                {(views.find(v => Number(v.no) === 65)?.status !== "03") && (() => {
                  switch (battery1) {
                    case '00':
                      return <image src={require('@/pages/assets/dianchi1.png')} className={Styles.iconbattery1} />;
                    case '01':
                      return <image src={require('@/pages/assets/dianchi2.png')} className={Styles.iconbattery1} />;
                    case '02':
                      return <image src={require('@/pages/assets/dianchi3.png')} className={Styles.iconbattery1} />;
                    case '03':
                      return <image src={require('@/pages/assets/dianchi4.png')} className={Styles.iconbattery1} />;
                    case '04':
                      return <image src={require('@/pages/assets/dianchi5.png')} className={Styles.iconbattery1} />;
                    case 'FF':
                      return <image src={require('@/pages/assets/dianchi0.png')} className={Styles.iconbattery1} />;
                    default:
                      return null;
                  }
                })()}
              </view>
            </view>
            
          </view>

          {/* 室内温湿度 */}
          <view className={Styles.vv2}>
            {/* 左边 温度 */}
            <view className={Styles.leftView}>
              <view className={Styles.rowAlign}>
                <image src={require('@/pages/assets/wendu1.png')} style={{ height: "66rpx", width:"72rpx" }} />

                {/* 整数部分 */}
                <Text className={Styles.indoorInteger}>
                  {(() => { 
                    const s = views.find(v => Number(v.no) === 65)?.status;
                    if (s === '01') return 'HH';
                    if (s === '02') return 'LL';
                    if (s === '03') return '--';

                    let converted = IndoorTemperature;
                    if (tempunit === '℉') converted = (IndoorTemperature * 9 / 5) + 32;
                    return converted.toFixed(1).split('.')[0];
                  })()}
                </Text>
                <view style={{color:"#FFFFFF",marginLeft:"6rpx"}}>.</view>
                {/* 单位 + 小数 */}
                <view className={Styles.decimalWrapper}>
                  <text className={Styles.indoorDecimal}>
                    {(() => {
                      const s = views.find(v => Number(v.no) === 65)?.status;
                      if (s === '01') return 'H';
                      if (s === '02') return 'L';
                      if (s === '03') return '-';

                      let converted = IndoorTemperature;
                      if (tempunit === '℉') converted = (IndoorTemperature * 9 / 5) + 32;
                      return "" + converted.toFixed(1).split('.')[1];
                    })()}
                  </text>
                  <text className={Styles.indoorUnit}>{tempunit}</text>
                </view>

                {/* 温度 上下箭头 */}
                <view className={Styles.arrowWrapper}>
                  {AlertSwitchs.find(item => item.key === '65')?.value === '03' && (
                    <>
                      <image src={require('@/pages/assets/up.png')}
                        className={Styles.iconupdown}
                        style={{ top: 0, visibility: indoorShowUp ? 'hidden' : 'visible' }} />
                      <image src={require('@/pages/assets/up.png')}
                        className={`${Styles.iconupdown} ${Styles.blinking}`}
                        style={{ top: 0, visibility: indoorShowUp ? 'visible' : 'hidden' }} />
                    </>
                  )}
                  {AlertSwitchs.find(item => item.key === '65')?.value === '03' && (
                    <>
                      <image src={require('@/pages/assets/down.png')}
                        className={Styles.iconupdown}
                        style={{ bottom: 0, visibility: indoorShowDown ? 'hidden' : 'visible' }} />
                      <image src={require('@/pages/assets/down.png')}
                        className={`${Styles.iconupdown} ${Styles.blinking}`}
                        style={{ bottom: 0, visibility: indoorShowDown ? 'visible' : 'hidden' }} />
                    </>
                  )}
                </view>
              </view>
            </view>

            {/* 右边 湿度 */}
            <view className={Styles.rightView}>
              <view className={Styles.rowAlign}>
                <image src={require('@/pages/assets/shuidi1.png')} style={{ height: "57rpx", width:"60rpx" }} />

                <Text className={Styles.indoorInteger}>
                  {(() => {
                    const s = views.find(v => Number(v.no) === 66)?.status;
                    return s === '03' ? '--' : s === '01' ? 'HH' : s === '02' ? 'LL' : Math.round(IndoorHumidity);
                  })()}
                </Text>

                <view className={Styles.decimalWrapper}>
                  <text className={Styles.indoorDecimal}>%</text>
                </view>

                {/* 湿度 上下箭头 */}
                <view className={Styles.arrowWrapper}>
                  {AlertSwitchs.find(item => item.key === '66')?.value === '03' && (
                    <>
                      <image src={require('@/pages/assets/up.png')}
                        className={Styles.iconupdown}
                        style={{ top: 0, visibility: indoorHumidityShowUp ? 'hidden' : 'visible' }} />
                      <image src={require('@/pages/assets/up.png')}
                        className={`${Styles.iconupdown} ${Styles.blinking}`}
                        style={{ top: 0, visibility: indoorHumidityShowUp ? 'visible' : 'hidden' }} />
                    </>
                  )}
                  {AlertSwitchs.find(item => item.key === '66')?.value === '03' && (
                    <>
                      <image src={require('@/pages/assets/down.png')}
                        className={Styles.iconupdown}
                        style={{ bottom: 0, visibility: indoorHumidityShowDown ? 'hidden' : 'visible' }} />
                      <image src={require('@/pages/assets/down.png')}
                        className={`${Styles.iconupdown} ${Styles.blinking}`}
                        style={{ bottom: 0, visibility: indoorHumidityShowDown ? 'visible' : 'hidden' }} />
                    </>
                  )}
                </view>
              </view>
            </view>
          </view>


          {/* 气压 */}
          {/* {isinHg && (
            <view>
              <view
                style={{
                  background: "#2ea9ff",
                  height: "4rpx",
                  width: "622rpx",
                  marginLeft: "60rpx"
                }}
              ></view>
              <view className={Styles.vv3}>
                <view>
                  <view className={Styles.leftView}>
                    <image src={require('@/pages/assets/Pressure.png')} className={Styles.icon4} />
                    <Text className={Styles.text6}>
                      {Strings.getLang('pressure')}
                    </Text>
                  </view>
                </view>
                <view>
                </view>
                <view>
                  <view className={Styles.rightView}>
                    <Text className={Styles.text6}>
                      {getValueWithStatus('6d', inHg)}
                    </Text>
                    <Text className={Styles.text7}>
                      {preunit}
                    </Text>
                  </view>
                </view>
              </view>
            </view>
          )} */}
          </view>
        </view>
        {/* 第二张背景图片，覆盖在第一张上面 */}
        {/* <View className={Styles.v1} style={{
          position: 'absolute',
          top: "30%",
          left: 0,
          width: '100%',
          height: '520rpx',
          // backgroundImage: `url(${require('@/pages/assets/BG2.png')})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          zIndex: 1
        }} >
          
        </View> */}
        {/* 第三张背景图片，覆盖在第一张上面 */}
        {/* <View className={Styles.v1} style={{
          position: 'absolute',
          // top: "45%",
          left: "0%",
          width: '100%',
          height: "45%",
          // backgroundImage: `url(${require('@/pages/assets/BG3.png')})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          pointerEvents: 'none', // 确保点击事件穿透到下面的元素
          zIndex: 2
          
        }} >
        <view className={Styles.vv40} style={{backgroundColor: '#129efd' ,backgroundImage: `url(${require('@/pages/assets/wendubgjj.png')})`, backgroundSize: 'cover', backgroundPosition: 'center'}}>
          
        </view>
        </View> */}

          {/* 滚动视图 - 调整为与上方图片底部重叠，添加独立的背景层 */}
          <view style={{
              width:"100%",
              height:"auto",
              position: 'relative',
              top: '70%', // 负值实现与上方图片底部重叠
              zIndex: 1
            }}>  
            {/* 独立的背景层 */}
            <view style={{
              position: 'absolute',
              width:"96%",
              height:"100%",
              background:"#95d0fc",
              marginLeft:"2%", // 左右各留10%空白实现居中
              borderRadius:"10rpx",
              zIndex: -1
            }}/>
            
            {/* ScrollView容器保持原有宽度和位置 */}
            <View
              style={{
                padding: '10rpx 5rpx',
                marginTop: '0%',
                marginLeft:"3%",
                width:"94%"
              }}
            >
              {(() => {
  // 先过滤出需要显示的数据
  const filteredData = scrolldata.slice(1, 12).filter(item => 
    !scrollnum.some(num => num.toLowerCase() === item.no.toLowerCase())
  );
  
  // 计算总页数
  const totalPages = Math.ceil(filteredData.length / 4);
  
  // 处理数据，确保最后一页有4个item（如果需要从上一页借一个）
  const pagesData = [];
  for (let i = 0; i < totalPages; i++) {
    const startIndex = i * 4;
    let endIndex = startIndex + 4;
    
    // 如果是最后一页且不足4个item
    if (i === totalPages - 1 && filteredData.slice(startIndex).length < 4 && i > 0) {
      // 从前一页借一个item
      const prevPageStart = (i - 1) * 4;
      const prevPageData = filteredData.slice(prevPageStart, startIndex);
      const lastItemOfPrevPage = prevPageData[prevPageData.length - 1];
      
      pagesData.push([lastItemOfPrevPage, ...filteredData.slice(startIndex)]);
    } else {
      pagesData.push(filteredData.slice(startIndex, endIndex));
    }
  }
  
  return (
    <Swiper
      style={{ 
        height: '300rpx',
        width: '100%', // 确保Swiper占满宽度
      }}
      indicatorDots={true}
      autoplay={false}
    >
      {pagesData.map((pageItems, pageIndex) => (
        <SwiperItem key={pageIndex}>
          <View
            style={{
              display: 'flex',
              flexDirection: 'row',
              justifyContent: 'flex-start', // 改为flex-start
              alignItems: 'center',
              height: '100%',
              width: '100%',
              paddingLeft: '3rpx'  , // 只在左侧添加内边距
              boxSizing: 'border-box',
            }}
          >
            {pageItems.map((item, index) => {
              const isBorrowedItem = pageIndex > 0 && 
                pageIndex === totalPages - 1 && 
                filteredData.slice(pageIndex * 4).length < 4 && 
                index === 0;
              
              // 计算每个item的右边距，最后一个item右边距为0
              const marginRight = index === pageItems.length - 1 ? '20rpx' : gapRpx;

              return (
                <View
                  key={`${pageIndex}-${index}`}
                  style={{
                    flexShrink: 0,
                    width: `${cardWidth}rpx`,
                    backgroundColor: '#fff',
                    height: '260rpx',
                    borderRadius: '16rpx',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    padding: '10rpx 0',
                    marginRight: marginRight, // 使用计算后的右边距
                    // opacity: isBorrowedItem ? 0.6 : 1,
                  }}
                >
                  {/* 标题区域 - 固定高度 */}
                  <View style={{
                    height: '50rpx',
                    width: '100%',
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    padding: '0 10rpx',
                    marginTop: '5rpx'
                  }}>
                    <Text
                      style={{
                        fontSize: '22rpx',
                        fontWeight: 500,
                        color: '#333',
                        textAlign: "center",
                        lineHeight: '25rpx',
                        maxHeight: '50rpx',
                        overflow: 'hidden',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical'
                      }}>
                      {item.title}
                    </Text>
                  </View>
                  
                  {/* 时间 - 固定高度 */}
                  <Text
                    style={{
                      fontSize: '18rpx', 
                      color: item.time === "00" ? "#FFF" : '#999',
                      height: '25rpx',
                      lineHeight: '25rpx',
                      marginTop: '2rpx'
                    }}
                  > 
                    {item.time}
                  </Text>
                  
                  {/* 图标区域 - 固定高度 */}
                  <View style={{
                    height: '70rpx',
                    width: '100%',
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    marginTop: '8rpx',
                    position: 'relative'
                  }}>
                    <image 
                      src={item.icon} 
                      style={{
                        height: "60rpx",
                        width: "60rpx",
                        objectFit: 'contain'
                      }} 
                    />
                    
                    {/* 报警图标 */}
                    {(item.no === "67" || item.no === "68" || item.no === "69" || item.no === "6b" || item.no === "6a" || item.no === "6c") && (
                      <View style={{ 
                        position: 'absolute', 
                        left: '50%',
                        marginLeft: '40rpx',
                        height: '59rpx',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                      }}>
                        {/* 报警图标代码保持不变 */}
                      </View>
                    )}
                  </View>
                  
                  {/* 数值区域 - 固定高度 */}
                  <View style={{
                    marginTop: '12rpx',
                    display: 'flex',
                    flexDirection: 'row',
                    justifyContent: 'center',
                    alignItems: 'baseline',
                    height: '35rpx'
                  }}>
                    <Text>
                      <Text>
                        {(() => {
                          if (item.value === undefined) {
                            console.log(`[Null Check] 检测到空值 no: ${item.no}, title: ${item.title}`);
                            return "--";
                          }
                          else {
                            return getValueWithStatus(item.no, item.value);
                          }
                        })()}
                      </Text>
                    </Text>
                    {item.img0 && ['00', '01', '02', '03', '04'].includes(item.img0) && item.value !== "--" && (
                      <Text
                        style={{
                          marginLeft: '4rpx',
                          color: 'gray',
                          fontSize: '28rpx',
                        }}
                      >
                        {item.unit}
                      </Text>
                    )}
                  </View>
                  
                  {/* 单位/电池区域 - 固定高度 */}
                  <View style={{
                    height: '30rpx',
                    marginTop: '5rpx',
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center'
                  }}>
                    {
                      (() => {
                        if (item.img0 && ['00', '01', '02', '03', '04'].includes(item.img0) && item.value !== "--") {
                          return <Image
                            src={(() => {
                              if (item.no === '67' || item.no === '68') {
                                switch (battery2) {
                                  case '00':
                                    return require('@/pages/assets/dianchi1.png');
                                  case '01':
                                    return require('@/pages/assets/dianchi2.png');
                                  case '02':
                                    return require('@/pages/assets/dianchi3.png');
                                  case '03':
                                    return require('@/pages/assets/dianchi4.png');
                                  case '04':
                                    return require('@/pages/assets/dianchi5.png');
                                  default:
                                    return require('@/pages/assets/dianchi0.png');
                                }
                              }
                              else if (item.no === '69') {
                                switch (battery3) {
                                  case '00':
                                    return require('@/pages/assets/dianchi1.png');
                                  case '01':
                                    return require('@/pages/assets/dianchi2.png');
                                  case '02':
                                    return require('@/pages/assets/dianchi3.png');
                                  case '03':
                                    return require('@/pages/assets/dianchi4.png');
                                  case '04':
                                    return require('@/pages/assets/dianchi5.png');
                                  default:
                                    return require('@/pages/assets/dianchi0.png');
                                }
                              }
                              else if (item.no === '6b') {
                                switch (battery4) {
                                  case '00':
                                    return require('@/pages/assets/dianchi1.png');
                                  case '01':
                                    return require('@/pages/assets/dianchi2.png');
                                  case '02':
                                    return require('@/pages/assets/dianchi3.png');
                                  case '03':
                                    return require('@/pages/assets/dianchi4.png');
                                  case '04':
                                    return require('@/pages/assets/dianchi5.png');
                                  default:
                                    return require('@/pages/assets/dianchi0.png');
                                }
                              }
                            })()}
                            style={{
                              width: '48rpx',
                              height: '24rpx',
                            }}
                          />
                        }
                        return <Text style={{ color: 'gray' }}>{item.unit}</Text>;
                      })()
                    }
                  </View>
                </View>
              );
            })}
          </View>
        </SwiperItem>
      ))}
    </Swiper>
  );
})()}
            </View>
          </view>

      </View>
      

      {/* 滚动视图 */}
      <View
          style={{
            padding: '10rpx 5rpx',
            // backgroundColor: '#f8f9fb',
            marginTop: '5%',
            marginLeft:"3%",
            width:"94%"
          }}
        >
          <ScrollView scrollX >
            <View
              style={{
                display: 'flex',
                flexDirection: 'row',
                // width: `${totalWidthRpx}rpx`,
                // width:"2890rpx",
                // height: '300rpx',
              }}
            >
              {scrolldata.slice(12,19).map((item, index) => {
                const marginLeft = index === 0 ? sideMargin : 0;
                const marginRight =
                  index === scrolldata.length - 1 ? sideMargin : gapRpx;

                if (scrollnum.some(num => num.toLowerCase() === item.no.toLowerCase())) {
                  return null; // 不渲染该项
                }

                return (
                  <View
                    key={index}
                    style={{
                      flexShrink: 0,
                      width: `${cardWidth}rpx`,
                      // height: '150rpx',
                      backgroundColor: '#fff',
                      height: '260rpx',
                      borderRadius: '16rpx',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      // justifyContent: 'flex-start',
                      padding: '8rpx 0',
                      // marginLeft: `${marginLeft}rpx`,
                      marginRight: `${marginRight}rpx`,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: '22rpx',
                        marginTop: '25rpx',
                        fontWeight: 500,
                        color: '#333',
                        // whiteSpace: 'nowrap',    // 禁止换行
                        // overflow: 'hidden',      // 隐藏溢出
                        textOverflow: 'ellipsis', // 超出显示...
                        width: '100%',           // 需要固定宽度
                        textAlign:"center",
                        // background:"skyblue",
                        height:"50rpx"
                      }}>
                      {item.title}
                    </Text>
                    <Text
                      style={{fontSize: '18rpx', color: item.time==="00"?"#FFF":'#999' }}
                    > 
                      {item.time}
                    </Text>
                    <view style={{display:"flex",flexDirection:"row"}}>
                      <image src={item.icon} className={Styles.iconsw} />
                      {(item.no === "67" || item.no === "68" || item.no === "69" || item.no === "6b" || item.no ==="6a" || item.no === "6c") && (
                        <view style={{ position: "relative", marginLeft: "5rpx",marginTop:"20rpx",height: "59rpx" }}>
                          {/* 根据 item.no 区分控制室外1、室外2和室外3的报警图标 */}
                          {/* 室外1温度 (67) */}
                          {item.no === "67" && AlertSwitchs.find(item => item.key === '67')?.value === "03" && (
                            <>
                              {/* 静态 UP 图 */}
                              <image 
                                src={require('@/pages/assets/up.png')} 
                                className={Styles.iconupdown}
                                style={{
                                  position: 'absolute',
                                  top: 0,
                                  visibility: outdoor1ShowUp ? 'hidden' : 'visible'
                                }}
                              />

                              {/* 闪动 UP 图 */}
                              <image 
                                src={require('@/pages/assets/up.png')} 
                                className={`${Styles.iconupdown} ${Styles.blinking}`}
                                style={{
                                  position: 'absolute',
                                  top: 0,
                                  visibility: outdoor1ShowUp ? 'visible' : 'hidden'
                                }}
                              />
                            </>
                          )}
                          {item.no === "67" && AlertSwitchs.find(item => item.key === '67')?.value === "03" && (
                            <>
                              {/* 静态 DOWN 图 */}
                              <image 
                                src={require('@/pages/assets/down.png')} 
                                className={Styles.iconupdown}
                                style={{
                                  position: 'absolute',
                                  bottom: 0,
                                  visibility: outdoor1ShowDown ? 'hidden' : 'visible'
                                }}
                              />

                              {/* 闪动 DOWN 图 */}
                              <image 
                                src={require('@/pages/assets/down.png')} 
                                className={`${Styles.iconupdown} ${Styles.blinking}`}
                                style={{
                                  position: 'absolute',
                                  bottom: 0,
                                  visibility: outdoor1ShowDown ? 'visible' : 'hidden'
                                }}
                              />
                            </>
                          )}
                          
                          {/* 室外1湿度 (68) */}
                          {item.no === "68" && AlertSwitchs.find(item => item.key === '68')?.value === "03" && (
                            <>
                              {/* 静态 UP 图 */}
                              <image 
                                src={require('@/pages/assets/up.png')} 
                                className={Styles.iconupdown}
                                style={{
                                  position: 'absolute',
                                  top: 0,
                                  visibility: outdoor1HumidityShowUp ? 'hidden' : 'visible'
                                }}
                              />

                              {/* 闪动 UP 图 */}
                              <image 
                                src={require('@/pages/assets/up.png')} 
                                className={`${Styles.iconupdown} ${Styles.blinking}`}
                                style={{
                                  position: 'absolute',
                                  top: 0,
                                  visibility: outdoor1HumidityShowUp ? 'visible' : 'hidden'
                                }}
                              />
                            </>
                          )}
                          {item.no === "68" && AlertSwitchs.find(item => item.key === '68')?.value === "03" && (
                            <>
                              {/* 静态 DOWN 图 */}
                              <image 
                                src={require('@/pages/assets/down.png')} 
                                className={Styles.iconupdown}
                                style={{
                                  position: 'absolute',
                                  bottom: 0,
                                  visibility: outdoor1HumidityShowDown ? 'hidden' : 'visible'
                                }}
                              />

                              {/* 闪动 DOWN 图 */}
                              <image 
                                src={require('@/pages/assets/down.png')} 
                                className={`${Styles.iconupdown} ${Styles.blinking}`}
                                style={{
                                  position: 'absolute',
                                  bottom: 0,
                                  visibility: outdoor1HumidityShowDown ? 'visible' : 'hidden'
                                }}
                              />
                            </>
                          )}
                          
                          {/* 室外2温度 (69) */}
                          {item.no === "69" && AlertSwitchs.find(item => item.key === '69')?.value === "03" && (
                            <>
                              {/* 静态 UP 图 */}
                              <image 
                                src={require('@/pages/assets/up.png')} 
                                className={Styles.iconupdown}
                                style={{
                                  position: 'absolute',
                                  top: 0,
                                  visibility: outdoor2ShowUp ? 'hidden' : 'visible'
                                }}
                              />

                              {/* 闪动 UP 图 */}
                              <image 
                                src={require('@/pages/assets/up.png')} 
                                className={`${Styles.iconupdown} ${Styles.blinking}`}
                                style={{
                                  position: 'absolute',
                                  top: 0,
                                  visibility: outdoor2ShowUp ? 'visible' : 'hidden'
                                }}
                              />
                            </>
                          )}
                          {item.no === "69" && AlertSwitchs.find(item => item.key === '69')?.value === "03" && (
                            <>
                              {/* 静态 DOWN 图 */}
                              <image 
                                src={require('@/pages/assets/down.png')} 
                                className={Styles.iconupdown}
                                style={{
                                  position: 'absolute',
                                  bottom: 0,
                                  visibility: outdoor2ShowDown ? 'hidden' : 'visible'
                                }}
                              />

                              {/* 闪动 DOWN 图 */}
                              <image 
                                src={require('@/pages/assets/down.png')} 
                                className={`${Styles.iconupdown} ${Styles.blinking}`}
                                style={{
                                  position: 'absolute',
                                  bottom: 0,
                                  visibility: outdoor2ShowDown ? 'visible' : 'hidden'
                                }}
                              />
                            </>
                          )}

                          {/* no === "6a"：outdoor2 湿度 */}
                          {item.no === "6a" && AlertSwitchs.find(item => item.key === '6a')?.value === "03" && (
                            <>
                              {/* 静态 UP 图 */}
                              <image 
                                src={require('@/pages/assets/up.png')} 
                                className={Styles.iconupdown}
                                style={{
                                  position: 'absolute',
                                  top: 0,
                                  visibility: outdoor2HumidityShowUp ? 'hidden' : 'visible'
                                }}
                              />

                              {/* 闪动 UP 图 */}
                              <image 
                                src={require('@/pages/assets/up.png')} 
                                className={`${Styles.iconupdown} ${Styles.blinking}`}
                                style={{
                                  position: 'absolute',
                                  top: 0,
                                  visibility: outdoor2HumidityShowUp ? 'visible' : 'hidden'
                                }}
                              />

                              {/* 静态 DOWN 图 */}
                              <image 
                                src={require('@/pages/assets/down.png')} 
                                className={Styles.iconupdown}
                                style={{
                                  position: 'absolute',
                                  bottom: 0,
                                  visibility: outdoor2HumidityShowDown ? 'hidden' : 'visible'
                                }}
                              />

                              {/* 闪动 DOWN 图 */}
                              <image 
                                src={require('@/pages/assets/down.png')} 
                                className={`${Styles.iconupdown} ${Styles.blinking}`}
                                style={{
                                  position: 'absolute',
                                  bottom: 0,
                                  visibility: outdoor2HumidityShowDown ? 'visible' : 'hidden'
                                }}
                              />
                            </>
                          )}

                          {/* no === "6b"：outdoor3 温度 */}
                          {item.no === "6b" && AlertSwitchs.find(item => item.key === '6b')?.value === "03" && (
                            <>
                              {/* 静态 UP 图 */}
                              <image 
                                src={require('@/pages/assets/up.png')} 
                                className={Styles.iconupdown}
                                style={{
                                  position: 'absolute',
                                  top: 0,
                                  visibility: outdoor3ShowUp ? 'hidden' : 'visible'
                                }}
                              />

                              {/* 闪动 UP 图 */}
                              <image 
                                src={require('@/pages/assets/up.png')} 
                                className={`${Styles.iconupdown} ${Styles.blinking}`}
                                style={{
                                  position: 'absolute',
                                  top: 0,
                                  visibility: outdoor3ShowUp ? 'visible' : 'hidden'
                                }}
                              />

                              {/* 静态 DOWN 图 */}
                              <image 
                                src={require('@/pages/assets/down.png')} 
                                className={Styles.iconupdown}
                                style={{
                                  position: 'absolute',
                                  bottom: 0,
                                  visibility: outdoor3ShowDown ? 'hidden' : 'visible'
                                }}
                              />

                              {/* 闪动 DOWN 图 */}
                              <image 
                                src={require('@/pages/assets/down.png')} 
                                className={`${Styles.iconupdown} ${Styles.blinking}`}
                                style={{
                                  position: 'absolute',
                                  bottom: 0,
                                  visibility: outdoor3ShowDown ? 'visible' : 'hidden'
                                }}
                              />
                            </>
                          )}

                          {/* no === "6c"：outdoor3 湿度 */}
                          {item.no === "6c" && AlertSwitchs.find(item => item.key === '6c')?.value === "03" && (
                            <>
                              {/* 静态 UP 图 */}
                              <image 
                                src={require('@/pages/assets/up.png')} 
                                className={Styles.iconupdown}
                                style={{
                                  position: 'absolute',
                                  top: 0,
                                  visibility: outdoor3HumidityShowUp ? 'hidden' : 'visible'
                                }}
                              />

                              {/* 闪动 UP 图 */}
                              <image 
                                src={require('@/pages/assets/up.png')} 
                                className={`${Styles.iconupdown} ${Styles.blinking}`}
                                style={{
                                  position: 'absolute',
                                  top: 0,
                                  visibility: outdoor3HumidityShowUp ? 'visible' : 'hidden'
                                }}
                              />

                              {/* 静态 DOWN 图 */}
                              <image 
                                src={require('@/pages/assets/down.png')} 
                                className={Styles.iconupdown}
                                style={{
                                  position: 'absolute',
                                  bottom: 0,
                                  visibility: outdoor3HumidityShowDown ? 'hidden' : 'visible'
                                }}
                              />

                              {/* 闪动 DOWN 图 */}
                              <image 
                                src={require('@/pages/assets/down.png')} 
                                className={`${Styles.iconupdown} ${Styles.blinking}`}
                                style={{
                                  position: 'absolute',
                                  bottom: 0,
                                  visibility: outdoor3HumidityShowDown ? 'visible' : 'hidden'
                                }}
                              />
                            </>
                          )}     
                        </view>
                      )}
                    </view>
                    <View
                      style={{
                        marginTop: '10rpx',
                        display: 'flex',
                        flexDirection: 'row',
                        justifyContent: 'center',
                        alignItems: 'baseline',
                      }}
                    >
                      <Text>
                        <Text>
                          {(() => {
                            // 仅做检测不改变显示逻辑
                            if (item.value === undefined) {
                              console.log(`[Null Check] 检测到空值 no: ${item.no}, title: ${item.title}`);
                              return "--";
                            
                            }
                            else{
                              return getValueWithStatus(item.no, item.value);
                            }
                            
                          })()}
                        </Text>
                      </Text>
                      {item.img0 && ['00', '01', '02', '03', '04'].includes(item.img0) && item.value!== "--" && (
                        <Text
                          style={{
                            marginLeft: '4rpx',
                            color: 'gray',
                            fontSize: '28rpx',
                          }}
                        >
                          {item.unit}
                        </Text>
                      )}
                    </View>
                    <view style={{ color: 'gray' }}>
                      {
                        (() => {
                          if (item.img0 && ['00', '01', '02', '03', '04'].includes(item.img0) && item.value!== "--" ) 
                          {
                            return <image
                              src={(() => {
                                if(item.no === '67' || item.no === '68') {
                                  switch (battery2) {
                                    case '00':
                                      return require('@/pages/assets/dianchi1.png');
                                    case '01':
                                      return require('@/pages/assets/dianchi2.png');
                                    case '02':
                                      return require('@/pages/assets/dianchi3.png');
                                    case '03':
                                      return require('@/pages/assets/dianchi4.png');
                                    case '04':
                                      return require('@/pages/assets/dianchi5.png');
                                    // case 'FF':
                                    default:
                                      // return require('@/pages/assets/dianchi0.png');
                                  }
                                }
                                else if(item.no === '69') {
                                  switch (battery3) {
                                    case '00':
                                      return require('@/pages/assets/dianchi1.png');
                                    case '01':
                                      return require('@/pages/assets/dianchi2.png');
                                    case '02':
                                      return require('@/pages/assets/dianchi3.png');
                                    case '03':
                                      return require('@/pages/assets/dianchi4.png');
                                    case '04':
                                      return require('@/pages/assets/dianchi5.png');
                                    // case 'FF':
                                    default:
                                      // return require('@/pages/assets/dianchi0.png');
                                  }
                                }
                                else if(item.no === '6b') {
                                  switch (battery4) {
                                    case '00':
                                      return require('@/pages/assets/dianchi1.png');
                                    case '01':
                                      return require('@/pages/assets/dianchi2.png');
                                    case '02':
                                      return require('@/pages/assets/dianchi3.png');
                                    case '03':
                                      return require('@/pages/assets/dianchi4.png');
                                    case '04':
                                      return require('@/pages/assets/dianchi5.png');
                                    // case 'FF':
                                    default:
                                      // return require('@/pages/assets/dianchi0.png');
                                  }
                                }
                              })()}
                              style={{
                                width: '48rpx',
                                height: '24rpx',
                              }}
                            />
                          }
                          return <Text style={{ color: 'gray' }}>{item.unit}</Text>;
                        })()
                      }
                    </view>
                  </View>
                );
              })}
            </View>
          </ScrollView>
        </View>


      
      {/* 底部渲染部分 */}
      
      {isSwiper && (
        <Swiper
          style={{
            width: '95%',
            height: '300rpx',
            borderRadius: '16rpx',
            margin: '0 auto',
            marginTop: '13%'
          }}
          duration={120}  // 过渡时间 120ms
          dots   // 显示指示点
          dotColor="rgba(0, 197, 246, 0.5)"  // 默认指示点颜色（半透明白色）
          dotActiveColor="#0e85caff"  // 当前选中指示点颜色（纯白色）
        >
          {swiperData.map((page, pageIndex) => (
            <SwiperItem key={pageIndex} style={{ marginBottom: '20rpx' }}>
              <View style={{ display: 'flex' }}>
                {page.map((item, index) => (
                  <View
                    key={index}
                  className={Styles.itemtext}
                  onClick={() => {
                    if (isLongPress.current) {
                      // 重置
                      isLongPress.current = false;
                      return;
                    }
                    console.log('点击 index:', index);
                    console.log('当前页 pageIndex:', pageIndex);
                    console.log('当前页数据:', swiperData[pageIndex]);
                    if (item.no === '69' || item.no === '6a' || item.no === '6b' || item.no === '6c') {
                      // 允许编辑
                      // setCurrentTarget(null); 
                      // setCurrentSwiperItem(item);
                      // setInputValue(item.time);
                      // setDialogContent(`修改：${item.time}`);
                      // setShowDialog(true);
                      // if(item.no === '69' || item.no === '6a'){
                      //   updateChannel(2,item.time)
                      // }
                      // else if(item.no === '6b' || item.no === '6c'){
                      //   updateChannel(3,item.time)
                      // }
                    } else {
                      console.log('此项不可编辑:', item.no);
                    }
                  }}
                  onTouchStart={() => {
                    isLongPress.current = false;
                    timerRef.current = setTimeout(() => {
                      isLongPress.current = true;
                    }, 500);
                  }}
                  onTouchEnd={() => {
                    if (timerRef.current) {
                      clearTimeout(timerRef.current);
                      timerRef.current = null;
                    }
                    if (isLongPress.current) {
                      console.log('长点击 index:', index);
                      
                      // 用新的提取函数
                      const flatList = extractNoTitle(latestData);
                      setOptions(flatList);
                      setSortedNos([]);
                      // setModalVisible(true);
                    }
                  }}
                  style={{
                    minWidth: '160rpx',
                    backgroundColor: '#ffffff',
                    margin: '0 10rpx',
                    borderRadius: '16rpx',
                    paddingTop: '10rpx',
                    paddingBottom: '10rpx',
                  }}
                  >
                    <View style={{ fontSize: '22rpx', marginTop: '20rpx' }}>{item.title}</View>
                    <View style={{ height: '18rpx', textAlign: 'center' }}>
                      {item.time && (
                        <Text style={{ fontSize: '18rpx', color: '#999' }}>{item.time}</Text>
                      )}
                    </View>
                    <view style={{display:"flex",flexDirection:"row"}}>
                      <image src={item.icon} className={Styles.iconsw} />
                    {(item.no === "69" || item.no === "6b" || item.no ==="6a" || item.no === "6c") && (
                    <view style={{ position: "relative", marginLeft: "5rpx",marginTop:"40rpx",height: "59rpx" }}>
                      {/* 根据 item.no 区分控制室外2和室外3的报警图标 */}
                      {item.no === "69" && AlertSwitchs.find(item => item.key === '69')?.value === "03" && (
                        <>
                          {/* 静态 UP 图 */}
                          <image 
                            src={require('@/pages/assets/up.png')} 
                            className={Styles.iconupdown}
                            style={{
                              position: 'absolute',
                              top: 0,
                              visibility: outdoor2ShowUp ? 'hidden' : 'visible'
                            }}
                          />

                          {/* 闪动 UP 图 */}
                          <image 
                            src={require('@/pages/assets/up.png')} 
                            className={`${Styles.iconupdown} ${Styles.blinking}`}
                            style={{
                              position: 'absolute',
                              top: 0,
                              visibility: outdoor2ShowUp ? 'visible' : 'hidden'
                            }}
                          />
                        </>
                      )}
                      {item.no === "69" && AlertSwitchs.find(item => item.key === '69')?.value === "03" && (
                        <>
                          {/* 静态 UP 图 */}
                          <image 
                            src={require('@/pages/assets/down.png')} 
                            className={Styles.iconupdown}
                            style={{
                              position: 'absolute',
                              bottom: 0,
                              visibility: outdoor2ShowDown ? 'hidden' : 'visible'
                            }}
                          />

                          {/* 闪动 UP 图 */}
                          <image 
                            src={require('@/pages/assets/down.png')} 
                            className={`${Styles.iconupdown} ${Styles.blinking}`}
                            style={{
                              position: 'absolute',
                              bottom: 0,
                              visibility: outdoor2ShowDown ? 'visible' : 'hidden'
                            }}
                          />
                        </>
                      )}

                      {/* no === "6a"：outdoor2 湿度 */}
                      {item.no === "6a" && AlertSwitchs.find(item => item.key === '6a')?.value === "03" && (
                        <>
                          {/* 静态 UP 图 */}
                          <image 
                            src={require('@/pages/assets/up.png')} 
                            className={Styles.iconupdown}
                            style={{
                              position: 'absolute',
                              top: 0,
                              visibility: outdoor2HumidityShowUp ? 'hidden' : 'visible'
                            }}
                          />

                          {/* 闪动 UP 图 */}
                          <image 
                            src={require('@/pages/assets/up.png')} 
                            className={`${Styles.iconupdown} ${Styles.blinking}`}
                            style={{
                              position: 'absolute',
                              top: 0,
                              visibility: outdoor2HumidityShowUp ? 'visible' : 'hidden'
                            }}
                          />

                          {/* 静态 DOWN 图 */}
                          <image 
                            src={require('@/pages/assets/down.png')} 
                            className={Styles.iconupdown}
                            style={{
                              position: 'absolute',
                              bottom: 0,
                              visibility: outdoor2HumidityShowDown ? 'hidden' : 'visible'
                            }}
                          />

                          {/* 闪动 DOWN 图 */}
                          <image 
                            src={require('@/pages/assets/down.png')} 
                            className={`${Styles.iconupdown} ${Styles.blinking}`}
                            style={{
                              position: 'absolute',
                              bottom: 0,
                              visibility: outdoor2HumidityShowDown ? 'visible' : 'hidden'
                            }}
                          />
                        </>
                      )}

                      {/* no === "6b"：outdoor3 温度 */}
                      {item.no === "6b" && AlertSwitchs.find(item => item.key === '6b')?.value === "03" && (
                        <>
                          {/* 静态 UP 图 */}
                          <image 
                            src={require('@/pages/assets/up.png')} 
                            className={Styles.iconupdown}
                            style={{
                              position: 'absolute',
                              top: 0,
                              visibility: outdoor3ShowUp ? 'hidden' : 'visible'
                            }}
                          />

                          {/* 闪动 UP 图 */}
                          <image 
                            src={require('@/pages/assets/up.png')} 
                            className={`${Styles.iconupdown} ${Styles.blinking}`}
                            style={{
                              position: 'absolute',
                              top: 0,
                              visibility: outdoor3ShowUp ? 'visible' : 'hidden'
                            }}
                          />

                          {/* 静态 DOWN 图 */}
                          <image 
                            src={require('@/pages/assets/down.png')} 
                            className={Styles.iconupdown}
                            style={{
                              position: 'absolute',
                              bottom: 0,
                              visibility: outdoor3ShowDown ? 'hidden' : 'visible'
                            }}
                          />

                          {/* 闪动 DOWN 图 */}
                          <image 
                            src={require('@/pages/assets/down.png')} 
                            className={`${Styles.iconupdown} ${Styles.blinking}`}
                            style={{
                              position: 'absolute',
                              bottom: 0,
                              visibility: outdoor3ShowDown ? 'visible' : 'hidden'
                            }}
                          />
                        </>
                      )}

                      {/* no === "6c"：outdoor3 湿度 */}
                      {item.no === "6c" && AlertSwitchs.find(item => item.key === '6c')?.value === "03" && (
                        <>
                          {/* 静态 UP 图 */}
                          <image 
                            src={require('@/pages/assets/up.png')} 
                            className={Styles.iconupdown}
                            style={{
                              position: 'absolute',
                              top: 0,
                              visibility: outdoor3HumidityShowUp ? 'hidden' : 'visible'
                            }}
                          />

                          {/* 闪动 UP 图 */}
                          <image 
                            src={require('@/pages/assets/up.png')} 
                            className={`${Styles.iconupdown} ${Styles.blinking}`}
                            style={{
                              position: 'absolute',
                              top: 0,
                              visibility: outdoor3HumidityShowUp ? 'visible' : 'hidden'
                            }}
                          />

                          {/* 静态 DOWN 图 */}
                          <image 
                            src={require('@/pages/assets/down.png')} 
                            className={Styles.iconupdown}
                            style={{
                              position: 'absolute',
                              bottom: 0,
                              visibility: outdoor3HumidityShowDown ? 'hidden' : 'visible'
                            }}
                          />

                          {/* 闪动 DOWN 图 */}
                          <image 
                            src={require('@/pages/assets/down.png')} 
                            className={`${Styles.iconupdown} ${Styles.blinking}`}
                            style={{
                              position: 'absolute',
                              bottom: 0,
                              visibility: outdoor3HumidityShowDown ? 'visible' : 'hidden'
                            }}
                          />
                        </>
                      )}
                      
                    </view>
                  )}
                    </view>
                    
                    <View
                      style={{
                        marginTop: '20rpx',
                        display: 'flex',
                        flexDirection: 'row',
                        justifyContent: 'center',
                        alignItems: 'baseline',
                      }}
                    >
                      <Text>
                        <Text>
                          {(() => {
                            // 仅做检测不改变显示逻辑
                            if (item.value === undefined) {
                              console.log(`[Null Check] 检测到空值 no: ${item.no}, title: ${item.title}`);
                              return "测试";
                            
                            }
                            else{
                            //   if (item.no === '7c') {
                            //   const value = Number(item.value);
                            //   const display = getValueWithStatus(item.no, item.value);
                            //   if (display === '--') {
                            //     return display;
                            //   } else {
                            //     if (hotnum < 26) {
                            //       return Strings.getLang('low');
                            //     } else if (hotnum > 60) {
                            //       return Strings.getLang('high');
                            //     } else {
                            //       return display;
                            //     }
                            //   }
                            // } else if (item.no === '7d') {
                            //   const value = Number(item.value);
                            //   const display = getValueWithStatus(item.no, item.value);
                            //   if (display === '--') {
                            //     return display;
                            //   } else {
                            //     if (coldnum < -65) {
                            //       return Strings.getLang('low');
                            //     } else if (value > 18) {
                            //       return Strings.getLang('high');
                            //     } else {
                            //       return display;
                            //     }
                            //   }
                            // } 
                            // else {
                            //     return getValueWithStatus(item.no, item.value);
                            //   }
                            return getValueWithStatus(item.no, item.value);
                            }
                            
                          })()}
                        </Text>
                      </Text>
                      {item.img0 && item.unit && (
                        <Text
                          style={{
                            marginLeft: '4rpx',
                            color: 'gray',
                            fontSize: '28rpx',
                          }}
                        >
                          {item.unit}
                        </Text>
                      )}
                    </View>
                    <View
                      style={{
                        display: 'flex',
                        justifyContent: 'center',
                        marginTop: item.img0 ? '15rpx' : '0rpx',
                      }}
                    >
                      {item.img0 ? (
                        <image
                          src={(() => {
                            if(item.no === '69') {
                              switch (battery3) {
                                case '00':
                                  return require('@/pages/assets/dianchi1.png');
                                case '01':
                                  return require('@/pages/assets/dianchi2.png');
                                case '02':
                                  return require('@/pages/assets/dianchi3.png');
                                case '03':
                                  return require('@/pages/assets/dianchi4.png');
                                case '04':
                                  return require('@/pages/assets/dianchi5.png');
                                // case 'FF':
                                default:
                                  // return require('@/pages/assets/dianchi0.png');
                              }
                            }
                            else if(item.no === '6b') {
                              switch (battery4) {
                                case '00':
                                  return require('@/pages/assets/dianchi1.png');
                                case '01':
                                  return require('@/pages/assets/dianchi2.png');
                                case '02':
                                  return require('@/pages/assets/dianchi3.png');
                                case '03':
                                  return require('@/pages/assets/dianchi4.png');
                                case '04':
                                  return require('@/pages/assets/dianchi5.png');
                                // case 'FF':
                                default:
                                  // return require('@/pages/assets/dianchi0.png');
                              }
                            }
                          })()}
                          style={{
                            width: '48rpx',
                            height: '24rpx',
                          }}
                        />
                      ) : item.unit? (
                        <Text style={{ color: 'gray' }}>
                          {(() => {
                            // 仅做检测不改变显示逻辑
                            if (item.no === '7c') {
                              const value = Number(item.value);
                              if (hotnum < 26) {
                                return "";
                              } else if (hotnum > 60) {
                                return "";
                              } else {
                                return item.unit;
                              }
                            } else if (item.no === '7d') 
                            {
                              const value = Number(item.value);
                              if (coldnum < -65) {
                                return "";
                              } else if (value > 18) {
                                return "";
                              } else {
                                return item.unit;
                              }
                            } else {
                              return item.unit;
                            }  
                          })()}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ))}
              </View>
            </SwiperItem>
          ))}
        </Swiper>
      )}

      

      

      {/* 背景层 */}
      {modalVisible && (
        <View
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            backgroundColor: 'rgba(0,0,0,0.5)',
            zIndex: 998,
          }}
          onClick={() => {
            setModalVisible(false);
            setSortedList([]);
          }}
        />
      )}

      {/* 滚动排序弹窗层 */}
{modalVisible && (
  <>
    {/* 背景遮罩 */}
    <View
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        backgroundColor: 'rgba(0,0,0,0.5)',
        zIndex: 998,
      }}
      onClick={() => {
        setModalVisible(false);
        setSortedNos([]);
      }}
    />

    {/* 弹窗主体 */}
    <View
      style={{
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        backgroundColor: 'white',
        padding: '40rpx',
        borderRadius: '16rpx',
        minWidth: '550rpx',
        zIndex: 999,
      }}
      // 避免冒泡关闭
      onClick={() => {}}
    >
      <Text style={{ fontSize: '32rpx', marginBottom: '30rpx' }}>
        请选择显示顺序
      </Text>

      {/* 条目列表 */}
      {options.map((item) => {
        const indexInSorted = sortedNos.indexOf(item.no);
        return (
          <View
            key={item.no}
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              marginBottom: '20rpx',
              justifyContent: 'space-between',
            }}
            onClick={() => {
              if (indexInSorted === -1) {
                // 未选，添加
                setSortedNos([...sortedNos, item.no]);
              } else if (indexInSorted === sortedNos.length - 1) {
                // 是最后一个，允许取消
                const newSorted = [...sortedNos];
                newSorted.pop();
                setSortedNos(newSorted);
              } else {
                // 中间已选，不允许取消
                console.log('只能按顺序取消最后一个选项');
              }
            }}
          >
            {/* 顺序方框 */}
            <View
              style={{
                width: '30rpx',
                height: '30rpx',
                border: '1rpx solid #333',
                marginRight: '10rpx',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                backgroundColor: indexInSorted !== -1 ? '#409EFF' : '#fff',
                color: indexInSorted !== -1 ? '#fff' : '#333',
                fontSize: '20rpx',
                flexShrink: 0,
              }}
            >
              {indexInSorted !== -1 ? indexInSorted + 1 : ''}
            </View>

            {/* 左边 icon */}
            {item.icon && (
              <image
                src={item.icon}
                style={{
                  width: '40rpx',
                  height: '40rpx',
                  marginRight: '10rpx',
                  flexShrink: 0,
                }}
              />
            )}

            {/* 中间 title */}
            <Text style={{ flex: 1 }}>{item.title}</Text>

            {/* 右边 time */}
            {item.time && (
              <Text style={{ marginLeft: '10rpx', color: '#888' }}>
                {item.time}
              </Text>
            )}
          </View>
        );
      })}

      {/* 保存按钮 */}
      <View
        style={{
          backgroundColor: '#409EFF',
          color: '#fff',
          padding: '20rpx',
          borderRadius: '8rpx',
          textAlign: 'center',
          marginTop: '40rpx',
        }}
        onClick={() => {
          console.log('用户排序后的no数组：', sortedNos);

          let newSortedData;

          if (sortedNos.length === 0) {
            // 如果没选任何项，恢复原始数据
            newSortedData = originSwiperData;
          } else {
            // 正常处理
            newSortedData = processSwiperDataWithStrictOrder(
              originSwiperData,
              sortedNos
            );
        }
          setsavesortedNos([...sortedNos]);
          setSwiperData(newSortedData);
          setModalVisible(false);
          setSortedNos([]);
        }}
      >
        {Strings.getLang('save')}
      </View>
    </View>
  </>
)}

{/* 文本修改弹窗层 */}
{showDialog && (
  <View
    style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.5)',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      zIndex: 9999,
    }}
    // onClick={() => setShowDialog(false)}
  >
    <View
      style={{
        backgroundColor: '#fff',
        padding: '40rpx',
        borderRadius: '16rpx',
        width: '60%',
      }}
      onClick={() => {}} // 阻止冒泡
    >
      <Text style={{ marginBottom: '20rpx' }}>{dialogContent}</Text>
      
      {/* 正确的Input组件 */}
      <Input
        style={{
          border: '1px solid #ddd',
          padding: '20rpx',
          borderRadius: '8rpx',
          marginBottom: '30rpx',
          fontSize: '28rpx'
        }}
        placeholder="请输入内容"
        value={inputValue}
        onInput={(e) => setInputValue(e.detail.value)}
      />
      
      <View
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
        }}
      >
        <Text
          style={{
            padding: '10rpx 20rpx',
            marginRight: '20rpx',
            border: '1px solid #ddd',
            borderRadius: '6rpx',
          }}
          onClick={() => setShowDialog(false)}
        >
          {Strings.getLang('cancelText')}
        </Text>
        <Text
          style={{
            padding: '10rpx 20rpx',
            backgroundColor: '#1890ff',
            color: '#fff',
            borderRadius: '6rpx',
          }}
          onClick={() => {
            // 移除原有的默认值回退逻辑，直接使用trim后的输入值
            const validatedValue = inputValue.trim();

            if (currentTarget === 'indoor') {
              // 显示用：如果输入为空则使用默认值
              setIndoorText(validatedValue || DEFAULT_CH_NAMES[0]);
              // 上传用：直接使用输入值（可能是空字符串）
              updateChannel(0, validatedValue);
            } else if (currentTarget === 'outdoor') {
              setOutdoorText(validatedValue || DEFAULT_CH_NAMES[1]);
              updateChannel(1, validatedValue);
            } else if (currentSwiperItem) {
              const currentNo = currentSwiperItem.no;
              const pairedNo = 
                currentNo === '69' ? '6a' :
                currentNo === '6a' ? '69' :
                currentNo === '6b' ? '6c' :
                currentNo === '6c' ? '6b' : null;

              // 更新swiper显示（显示用）
              const newSwiperData = swiperData.map(page =>
                page.map(item => ({
                  ...item,
                  time: (item.no === currentNo || item.no === pairedNo) 
                    ? (validatedValue || DEFAULT_CH_NAMES[
                        currentNo === '69' || currentNo === '6a' ? 2 : 3
                      ]) 
                    : item.time
                }))
              );
              setSwiperData(newSwiperData);

              // 更新通道名称（上传用）
              if (currentNo === '69' || currentNo === '6a') {
                updateChannel(2, validatedValue);
              } else if (currentNo === '6b' || currentNo === '6c') {
                updateChannel(3, validatedValue);
              }
            }
            setShowDialog(false);
          }}

        >
          {Strings.getLang('save')}
        </Text>
      </View>
    </View>
  </View>
)}



        {/* <ScrollView
          scrollX={true}
          style={{
            width: '95%',
            backgroundColor: '#f6f7fb',
            borderRadius: '16rpx',
            overflow: 'hidden',
            margin: '0 auto', // Center
            marginTop: '13%'
          }}
        >
          <View style={{ display: 'flex' }}>
            <View
              className={Styles.itemtext}
              style={{
                minWidth: '160rpx',
                backgroundColor: '#ffffff',
                margin: '0 10rpx',
                borderRadius: '16rpx',
                paddingTop: '10rpx',  // Added top padding
                paddingBottom: '10rpx' // Added bottom padding
              }}
            >
              <View style={{ fontSize: '22rpx', marginTop: '20rpx' }}>降雨量(一小时)</View>
              <image src={require('@/pages/assets/shezhiyuliang.png')} className={Styles.iconsw} />
              <View style={{ marginTop: '40rpx' }}>{rainhour.toFixed(2)}</View>
              <view style={{ marginTop: '10rpx', color: "gray" }}>{rainunit}</view>
            </View>

            <View
              className={Styles.itemtext}
              style={{
                minWidth: '160rpx',
                backgroundColor: '#ffffff',
                margin: '0 10rpx',
                borderRadius: '16rpx',
                paddingTop: '10rpx',  // Added top padding
                paddingBottom: '10rpx' // Added bottom padding
              }}
            >
              <View style={{ fontSize: '22rpx', marginTop: '20rpx' }}>今日降雨量</View>
              <image src={require('@/pages/assets/shezhiyuliang.png')} className={Styles.iconsw} />
              <View style={{ marginTop: '40rpx' }}>{rainday.toFixed(2)}</View>
              <view style={{ marginTop: '10rpx', color: "gray" }}>{rainunit}</view>
            </View>

            <View
              className={Styles.itemtext}
              style={{
                minWidth: '160rpx',
                backgroundColor: '#ffffff',
                margin: '0 10rpx',
                borderRadius: '16rpx',
                paddingTop: '10rpx',  // Added top padding
                paddingBottom: '10rpx' // Added bottom padding
              }}
            >
              <View style={{ fontSize: '22rpx', marginTop: '20rpx' }}>日照强度</View>
              <image src={require('@/pages/assets/rizhaosa.png')} className={Styles.iconsw} />
              <View style={{ marginTop: '40rpx' }}>{sun} </View>
              <view style={{ marginTop: '10rpx', color: "gray" }}>Klux</view>
            </View>

            <View
              className={Styles.itemtext}
              style={{
                minWidth: '160rpx',
                backgroundColor: '#ffffff',
                margin: '0 10rpx',
                borderRadius: '16rpx',
                paddingTop: '10rpx',  // Added top padding
                paddingBottom: '10rpx' // Added bottom padding
              }}
            >
              <View style={{ fontSize: '22rpx', marginTop: '20rpx' }}>紫外线指数</View>
              <image src={require('@/pages/assets/rizhaosa.png')} className={Styles.iconsw} />
              <View style={{ marginTop: '40rpx' }}>{light}</View>
            </View>

            <View
              className={Styles.itemtext}
              style={{
                minWidth: '160rpx',
                backgroundColor: '#ffffff',
                margin: '0 10rpx',
                borderRadius: '16rpx',
                paddingTop: '10rpx',  // Added top padding
                paddingBottom: '10rpx' // Added bottom padding
              }}
            >
              <View style={{ fontSize: '22rpx', marginTop: '20rpx' }}>露点温度</View>
              <image src={require('@/pages/assets/shezhiwendu.png')} className={Styles.iconsw} />
              <View style={{ marginTop: '40rpx' }}>{otmp.toFixed(2)}</View>
              <view style={{ marginTop: '10rpx', color: "gray" }}>{tempunit}</view>
            </View>

            <View
              className={Styles.itemtext}
              style={{
                minWidth: '160rpx',
                backgroundColor: '#ffffff',
                margin: '0 10rpx',
                borderRadius: '16rpx',
                paddingTop: '10rpx',  // Added top padding
                paddingBottom: '10rpx' // Added bottom padding
              }}
            >
              <View style={{ fontSize: '22rpx', marginTop: '20rpx' }}>体感温度</View>
              <image src={require('@/pages/assets/shezhiwendu.png')} className={Styles.iconsw} />
              <View style={{ marginTop: '40rpx' }}>{ptmp.toFixed(2)}</View>
              <view style={{ marginTop: '10rpx', color: "gray" }}>{tempunit}</view>
            </View>

            <View
              className={Styles.itemtext}
              style={{
                minWidth: '160rpx',
                backgroundColor: '#ffffff',
                margin: '0 10rpx',
                borderRadius: '16rpx',
                paddingTop: '10rpx',  // Added top padding
                paddingBottom: '10rpx' // Added bottom padding
              }}
            >
              <View style={{ fontSize: '22rpx', marginTop: '20rpx' }}>酷热指数</View>
              <image src={require('@/pages/assets/shuidiyou.png')} className={Styles.iconsw} />
              <View style={{ marginTop: '40rpx' }}>{exhotnum === "NN.N" ? hotnum : exhotnum}</View>
              <view style={{ marginTop: '10rpx', color: "gray" }}>{tempunit}</view>
            </View>

            <View
              className={Styles.itemtext}
              style={{
                minWidth: '160rpx',
                backgroundColor: '#ffffff',
                margin: '0 10rpx',
                borderRadius: '16rpx',
                paddingTop: '10rpx',  // Added top padding
                paddingBottom: '10rpx' // Added bottom padding
              }}
            >
              <View style={{ fontSize: '22rpx', marginTop: '20rpx' }}>风寒指数</View>
              <image src={require('@/pages/assets/shuidiyou.png')} className={Styles.iconsw} />
              <View style={{ marginTop: '40rpx' }}>{excoldnum === "NN.N" ? coldnum : excoldnum}</View>
              <view style={{ marginTop: '10rpx', color: "gray" }}>{tempunit}</view>
            </View>
          </View>
        </ScrollView> 

        
      {/* <view className={Styles.occu}>0 </view>
      <view className={Styles.occu}>0 </view>
      <view className={Styles.occu}>0 </view>
        
      
      {/* <view className={Styles.vv5}>
        <view className={Styles.vv51}>
          <Text className={Styles.text6}>
            Temperature
            Outdoor-2
          </Text>
          <view className={Styles.vv52}>
            <image src={require('@/pages/assets/rizhaosa.png')} className={Styles.icon4} />
            <image src={require('@/pages/assets/updown.png')} className={Styles.iconupdown} />
          </view>
          <view className={Styles.vv53}>
            <Text className={Styles.text6}>
              {Outdoortemperature1}
            </Text>
            <Text className={Styles.text6}>
              °F
            </Text>
          </view>
          <image src={require('@/pages/assets/dianchi1.png')} className={Styles.icon5} />
          {(() => {
                switch (battery3) {
                  case '01':
                    return <image src={require('@/pages/assets/dianchi2.png')} className={Styles.icon5} />;
                  case '02':
                    return <image src={require('@/pages/assets/dianchi3.png')} className={Styles.icon5} />;
                  case '03':
                    return <image src={require('@/pages/assets/dianchi4.png')} className={Styles.icon5} />;
                  case '04':
                    return <image src={require('@/pages/assets/dianchi5.png')} className={Styles.icon5} />;
                  case 'FF':
                    return <image src={require('@/pages/assets/dianchi1.png')} className={Styles.icon5} />;
                  default:
                    return null;
                }
              })()}

        </view>
        <view className={Styles.vv51}>
          <Text className={Styles.text6}>
            Humidity
            Outdoor-2
          </Text>
          <view className={Styles.vv52}>
            <image src={require('@/pages/assets/shuidiyou.png')} className={Styles.icon4} />
          </view>
          <view className={Styles.vv53}>
            <Text className={Styles.text6}>
              {Outdoorhumidity1}
            </Text>
            <Text className={Styles.text6}>
              %
            </Text>
          </view>
          <image src={require('@/pages/assets/dianchi1.png')} className={Styles.icon5} />


        </view>
        <view className={Styles.vv51}>
          <Text className={Styles.text6}>
            Temperature
            Outdoor-3
          </Text>
          <view className={Styles.vv52}>
            <image src={require('@/pages/assets/rizhaosa.png')} className={Styles.icon4} />
          </view>
          <view className={Styles.vv53}>
            <Text className={Styles.text6}>
              {Outdoortemperature2}
            </Text>
            <Text className={Styles.text6}>
              °F
            </Text>
          </view>
          <image src={require('@/pages/assets/dianchi1.png')} className={Styles.icon5} />
          {(() => {
                switch (battery4) {
                  case '01':
                    return <image src={require('@/pages/assets/dianchi2.png')} className={Styles.icon5} />;
                  case '02':
                    return <image src={require('@/pages/assets/dianchi3.png')} className={Styles.icon5} />;
                  case '03':
                    return <image src={require('@/pages/assets/dianchi4.png')} className={Styles.icon5} />;
                  case '04':
                    return <image src={require('@/pages/assets/dianchi5.png')} className={Styles.icon5} />;
                  case 'FF':
                    return <image src={require('@/pages/assets/dianchi1.png')} className={Styles.icon5} />;
                  default:
                    return null;
                }
              })()}


        </view>
        <view className={Styles.vv51}>
          <Text className={Styles.text6}>
            Humidity
            Outdoor-3
          </Text>
          <view className={Styles.vv52}>
            <image src={require('@/pages/assets/shuidiyou.png')} className={Styles.icon4} />
          </view>
          <view className={Styles.vv53}>
            <Text className={Styles.text6}>
              {Outdoorhumidity2}
            </Text>
            <Text className={Styles.text6}>
              %
            </Text>
          </view>
          <image src={require('@/pages/assets/dianchi1.png')} className={Styles.icon5} />


        </view>
      </view> */}

      {/* <View className={Styles.vv6} >
      {/* 底部显示 */}
      {/* <view className={Styles.bottomItem}>
          <view className={Styles.vv6title}>
            <view style={{ marginLeft: '96rpx' }}>Outdoor-1</view>
            
            <view className={Styles.icon6}></view>
            {(() => {
                switch (battery3) {
                  case '01':
                    return <image src={require('@/pages/assets/dianchi2.png')} className={Styles.icon6} />;
                  case '02':
                    return <image src={require('@/pages/assets/dianchi3.png')} className={Styles.icon6} />;
                  case '03':
                    return <image src={require('@/pages/assets/dianchi4.png')} className={Styles.icon6} />;
                  case '04':
                    return <image src={require('@/pages/assets/dianchi5.png')} className={Styles.icon6} />;
                  case 'FF':
                    return <image src={require('@/pages/assets/dianchi1.png')} className={Styles.icon6} />;
                  default:
                    return null;
                }
              })()}
          </view>
          <view className={Styles.vv6middle}>
            <view style={{ marginLeft: '16rpx',fontSize:"22rpx" }}>Temperature</view>
            <view style={{ marginLeft: '76rpx',fontSize:"22rpx" }}>Humidity</view>
          </view>
          <view className={Styles.vv6icons}>
            <image src={require('@/pages/assets/updown.png')} className={Styles.iconupdown} />;
            <image src={require('@/pages/assets/rizhaosa.png')} className={Styles.vv6icon1} />
            <image src={require('@/pages/assets/xiao0.png')} className={Styles.vv6icon2} />
            <image src={require('@/pages/assets/shuidiyou.png')} className={Styles.vv6icon2} />
          </view>
          <view className={Styles.vv6data}>
            <view style={{ marginLeft: '16rpx',fontSize:"44rpx"}}>{Outdoortemperature2}°F</view>
            <view style={{ marginLeft: '120rpx',fontSize:"44rpx"}}>{Outdoorhumidity2}%</view>
          </view>
      </view>

      <view className={Styles.bottomItem}>
          <view className={Styles.vv6title}>
            <view style={{ marginLeft: '96rpx' }}>Outdoor-2</view>
            
            <view className={Styles.icon6}></view>
            {(() => {
                switch (battery4) {
                  case '01':
                    return <image src={require('@/pages/assets/dianchi2.png')} className={Styles.icon6} />;
                  case '02':
                    return <image src={require('@/pages/assets/dianchi3.png')} className={Styles.icon6} />;
                  case '03':
                    return <image src={require('@/pages/assets/dianchi4.png')} className={Styles.icon6} />;
                  case '04':
                    return <image src={require('@/pages/assets/dianchi5.png')} className={Styles.icon6} />;
                  case 'FF':
                    return <image src={require('@/pages/assets/dianchi1.png')} className={Styles.icon6} />;
                  default:
                    return null;
                }
              })()}
          </view>
          <view className={Styles.vv6middle}>
            <view style={{ marginLeft: '16rpx',fontSize:"22rpx" }}>Temperature</view>
            <view style={{ marginLeft: '76rpx',fontSize:"22rpx" }}>Humidity</view>
          </view>
          <view className={Styles.vv6icons}>
            <image src={require('@/pages/assets/updown.png')} className={Styles.iconupdown} />;
            <image src={require('@/pages/assets/rizhaosa.png')} className={Styles.vv6icon1} />
            <image src={require('@/pages/assets/xiao0.png')} className={Styles.vv6icon2} />
            <image src={require('@/pages/assets/shuidiyou.png')} className={Styles.vv6icon2} />
          </view>
          <view className={Styles.vv6data}>
            <view style={{ marginLeft: '16rpx',fontSize:"44rpx"}}>{Outdoortemperature2}°F</view>
            <view style={{ marginLeft: '120rpx',fontSize:"44rpx"}}>{Outdoorhumidity2}%</view>
          </view>
      </view> */}
      {/* <view className={Styles.vv4} style={{ backgroundImage: `url(${require('@/pages/assets/wendubgjj.png')})`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
          <view className={Styles.vv41}>
            <Text className={Styles.text8}>
              Outdoor-2
            </Text> */}

            {/* <image src={require('@/pages/assets/dianchi5.png')} className={Styles.icon4} />
          </view>

          <view className={Styles.vv42}>
            <view className={Styles.leftView}>
              <image src={require('@/pages/assets/updown.png')} className={Styles.iconupdown} />
              <image src={require('@/pages/assets/rizhaosa.png')} className={Styles.icon4} />
              <Text className={Styles.text6}>
                32
              </Text>
              <view className={Styles.vv21}>

                <text className={Styles.text7}>
                  °C
                </text>

                <text className={Styles.text8}>
                  .6
                </text>

              </view>
            </view>

            <view className={Styles.rightView}>
              <image src={require('@/pages/assets/shuidiyou.png')} className={Styles.icon4} />
              <Text className={Styles.text6}>
                70
              </Text>
              <Text className={Styles.text7}>
                %
              </Text>
            </view>

          </view>
        </view> */}
        
        {/* <view className={Styles.vv4} style={{ backgroundImage: `url(${require('@/pages/assets/wendubgjj.png')})`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
          <view className={Styles.vv41}>
            <Text className={Styles.text8}>
              Outdoor-3
            </Text>

            {/* <image src={require('@/pages/assets/dianchi5.png')} className={Styles.icon4} /> */}
            
          {/* <view className={Styles.vv42}>
            <view className={Styles.leftView}>
              <image src={require('@/pages/assets/rizhaosa.png')} className={Styles.icon4} />
              <Text className={Styles.text6}>
                32
              </Text>
              <view className={Styles.vv21}>

                <text className={Styles.text7}>
                  °C
                </text>

                <text className={Styles.text8}>
                  .6
                </text>

              </view>
            </view>

            <view className={Styles.rightView}>
              <image src={require('@/pages/assets/shuidiyou.png')} className={Styles.icon4} />
              <Text className={Styles.text6}>
                70
              </Text>
              <Text className={Styles.text7}>
                %
              </Text>
            </view>

          </view> */}
        {/* </view> */}
        {/* </View> */}


      <view style={{marginTop:"150rpx"}}>
        <Tabbar activeKey={active} safeAreaInsetBottom={true} inactiveColor="#01ABE8" activeColor="#01ABE8" onChange={onChange}>
          {/* {isAlarmAvailable && (
            <TabbarItem icon={require('@/pages/assets/alarm.png')}>
              {Strings.getLang('clock')}
            </TabbarItem>
          )} */}
          {isAlertAvailable && (
            <TabbarItem icon={require('@/pages/assets/temperature.png')}>
              {Strings.getLang('tempAlarm')}
            </TabbarItem>
          )}
          <TabbarItem icon={require('@/pages/assets/history.png')}>
            {Strings.getLang('historyCurve')}
          </TabbarItem>
          <TabbarItem icon={require('@/pages/assets/settings.png')}>
            {Strings.getLang('settings')}
          </TabbarItem>
        </Tabbar>
      </view>
      
    </>
  );
}

export default Home;
function handleRefresherRefresh() {
  throw new Error('Function not implemented.');
}

