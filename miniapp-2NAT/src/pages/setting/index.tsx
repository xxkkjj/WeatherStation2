import React, { useEffect, useState } from 'react';
import { checkOTAUpgradeStatus, getDpsInfos, navigateTo, openOTAUpgrade, Picker, router, setStorage, showToast, Text, usePageEvent, View } from '@ray-js/ray';
import Styles from './index.module.less';
import { Image } from '@ray-js/components'; // 图片暂时注释
import { NavBar, Checkbox, Button } from '@ray-js/smart-ui';
import { useDevice } from '@ray-js/panel-sdk';
import { applyMiddleware } from '@reduxjs/toolkit';
import { base64ToRaw } from '@ray-js/panel-sdk/lib/utils';
import Strings from '@/i18n';

export function Setting() {
  const { publishDps } = ty.device;
  const deviceId = useDevice(device => device.devInfo.devId);

  //接收编码：
  const [getcode,setgetcode] = useState('');
  
  //封装编码：
  const [sendcode,setsendcode] = useState('');

  //接收上传的数据：
  const [getData,setgetData] = useState("");

  //设置是否存在：
  const [isTemperature, setIsTemperature] = useState(true);
  const [isPressure, setIsPressure] = useState(true);
  const [isWind, setIsWind] = useState(true);
  const [isRain, setIsRain] = useState(true);
  
  const [isSound, setIsSound] = useState(false);
  const [isLanguage, setIsLanguage] = useState(false);
  const [isDate, setIsDate] = useState(false);
  const [isTime, setIsTime] = useState(false);
  const [isNightbright,setisNightbright] = useState(false);
  const [isNighttime,setisNighttime] = useState(false);
  const [isLight, setIsLight] = useState(false);
  const [isDaybright,setisDaybright] = useState(false);
  const [isLighttime,setisLighttime] = useState(false);
  
  // 统一的设备数据加载函数
  const loadDeviceData = async () => {
    try {
      setIsLoading(true);
      const res = await getDpsInfos({
        devId: deviceId,
        gwId: deviceId,
      });
      
      // 处理dp139数据（其他设置）
      const dp139 = res.find(item => item.dpId === 139);
      if (dp139) {
        console.log("139存在，值为:", dp139.value);
        //其他设置初始化方法:
        const dp136 = res.find(item => item.dpId == 136);
        if (dp136) {
          console.log("其他设置单位初始化数据：", base64ToRaw(dp136.value));
          const basicnum = base64ToRaw(dp136.value);
          parseBinaryConfig(basicnum);
        }

        //其他设置预设数据：
        console.log("其他设置单位预设数据：", base64ToRaw(dp139.value));
        const basicdata = base64ToRaw(dp139.value);
        processKeyValuePairs(basicdata);
      } else {
        console.log("139不存在");
      }
      
      // 处理dp129和dp131数据（设置单位相关）
      const dp129 = res.find(item => item.dpId == 129);
      if (dp129) {
        console.log("设置单位：", base64ToRaw(dp129.value));
        const getcode = base64ToRaw(dp129.value);
        applySettingsFromCode(unpackSettings(getcode));
      }
      
      const dp131 = res.find(item => item.dpId == 131);
      if (dp131) {
        console.log("设置单位功能：", base64ToRaw(dp131.value));
        const rawValue = base64ToRaw(dp131.value);
        setgetData(rawValue);
        const lastTwoChars = rawValue.slice(-2); // 取最后两位
        const binary = hexToBinary(lastTwoChars);
        console.log("设置单位功能二进制：", binary);
        
        // 功能赋值：
        const pressure3Unit = binary.slice(-3, -2) === '1';
        const wind3Unit = binary.slice(-2, -1) === '1';

        const pressureEnable = binary.slice(-5, -4) === '1';
        const windEnable = binary.slice(-6, -5) === '1';
        const temperatureEnable = binary.slice(-4, -3) === '1';
        const rainEnable = binary.slice(-1) === '1';

        // 气压
        const showPressure = pressure3Unit || pressureEnable;
        const pressureOptions = (pressureEnable && !pressure3Unit)
          ? ['hpa', 'inHg']
          : (pressure3Unit && !pressureEnable)
            ? ['hpa', 'inHg', 'mmHg']
            : (pressureEnable && pressure3Unit)
              ? ['hpa', 'inHg'] // 👈 同时开启时显示二单位
              : [];

        // 风速
        const showWind = wind3Unit || windEnable;
        const windOptions = (windEnable && !wind3Unit)
          ? ['km/h', 'mph']
          : (wind3Unit && !windEnable)
            ? ['km/h', 'mph', 'm/s']
            : (windEnable && wind3Unit)
              ? ['km/h', 'mph'] // 👈 同时开启时显示二单位
              : [];

        setUnitControls({
          showTemperature: temperatureEnable,
          showPressure,
          showWind,
          showRain: rainEnable,
          pressureOptions,
          windOptions
        });
      }
    } catch (error) {
      console.log("加载设备数据失败：" + error);
    } finally {
      setIsLoading(false);
    }
  };
  
  // 组件初始化时加载数据
  useEffect(() => {
    loadDeviceData();
  }, []);
  
  // 页面显示时重新加载数据
  usePageEvent('onShow', () => {
    loadDeviceData();
  });

  //可支持的语言：
  const [languageSupportHex, setLanguageSupportHex] = useState(0x01); // 示例值：bit0 + bit7 => 英文组 + 芬兰
  const [supportedLanguages, setSupportedLanguages] = useState([]);

  useEffect(() => {
    const langs = getSupportedLanguages(languageSupportHex);
    setSupportedLanguages(langs);
    // setIsLanguage(langs.length > 0);
    setLanguageIndex(0); // 重置索引
  }, [languageSupportHex]);
  function getSupportedLanguages(hexByte: number): { name: string; index: number }[] {
    const languageBits = [
      { name: '英文', bit: 0, index: 0 },
      { name: '德文', bit: 0, index: 1 },
      { name: '法文', bit: 0, index: 2 },
      { name: '意大利', bit: 0, index: 3 },
      { name: '荷兰', bit: 0, index: 4 },
      { name: '西班牙', bit: 0, index: 5 },
      { name: '葡萄牙', bit: 1, index: 6 },
      { name: '波兰', bit: 2, index: 7 },
      { name: '丹麦', bit: 3, index: 8 },
      { name: '捷克', bit: 4, index: 9 },
      { name: '斯洛伐克', bit: 5, index: 10 },
      { name: '瑞典', bit: 6, index: 11 },
      { name: '芬兰', bit: 7, index: 12 },
    ];
    return languageBits
      .filter(lang => ((hexByte >> lang.bit) & 1) === 1)
      .map(lang => ({ name: lang.name, index: lang.index }));
  }

  //可支持的亮度：
  // 亮度支持等级（十六进制，0x05表示支持5级：L1-L5）
    const [brightnessHex,setbrightnessHex] = useState(0x01);

    // 构造支持的亮度等级 ['L1', 'L2', ..., 'Ln']
    const getBrightnessLevels = (hexValue: number): string[] => {
      const count = Math.min(hexValue, 5); // 最多只支持到 L5
      return Array.from({ length: count }, (_, i) => `L${i + 1}`);
    };
  
    const brightnessOptions = getBrightnessLevels(brightnessHex);

  //设置选项控制：
  const [timeFormat, setTimeFormat] = useState(true); // true = 12HR, false = 24HR
  const [dateFormat, setDateFormat] = useState(true); // true = YMD, false = DMY
  const [temperature, setTemperature] = useState(false); // true = ℃, false = ℉
  const [pressure, setPressure] = useState('hpa'); // mmHg, inHg, hpa
  const [wind, setWind] = useState('km/h'); // m/s, km/h, MPH
  const [rain, setRain] = useState(true); // true = mm, false = INCH
  const [soundMode, setSoundMode] = useState(true); // true = on
  const [lightMode, setLightMode] = useState(true); // true = on
  const [languageIndex, setLanguageIndex] = useState(0);
  const [lightTimerIndex, setLightTimerIndex] = useState(0); // 默认 0 秒
  const [dayBrightnessIndex, setDayBrightnessIndex] = useState(0);
  const [nightBrightnessIndex, setNightBrightnessIndex] = useState(0);

  const [lightTimerMax, setLightTimerMax] = useState(60);
  const onClickLeft = () => router.back();

    //十六进制转二进制
    const hexToBinary = (hexString: string): string => {
      // 去除可能的 '0x' 前缀
      const cleanHex = hexString.replace(/^0x/, '');
      // 十六进制 → 十进制 → 二进制
      return parseInt(cleanHex, 16).toString(2);
    };
  
  
  //功能初始化：
  // 新增控制状态（默认全部显示且选项完整）
  const [unitControls, setUnitControls] = useState({
    showTemperature: true,
    showPressure: true,
    showWind: true,
    showRain: true,
    pressureOptions: ['hpa', 'inHg', 'mmHg'], // 完整气压选项
    windOptions: ['km/h', 'mph', 'm/s']       // 完整风速选项
  });

  

  //预设数据：
  usePageEvent('onShow', () => {
    getDpsInfos({
      devId: deviceId,
      gwId: deviceId,
    })
      .then(res => {
        // 将对象转换为字符串
        console.log("设置单位：", base64ToRaw(res.find(item => item.dpId == 129).value));
        const getcode = base64ToRaw(res.find(item => item.dpId == 129).value);

        // applySettingsFromCode(getcode);
        //:临时修改赋值方法：
        applySettingsFromCode(unpackSettings(getcode));

        console.log("设置单位功能：", base64ToRaw(res.find(item => item.dpId == 131).value));
        const rawValue = base64ToRaw(res.find(item => item.dpId == 131).value);
        setgetData(rawValue);
        const lastTwoChars = rawValue.slice(-2); // 取最后两位
        const binary = hexToBinary(lastTwoChars);
        console.log("设置单位功能二进制：", binary);
        console.log("雨量单位功能", binary.slice(-1));
        console.log("风速三单位功能", binary.slice(-2,-1));
        console.log("气压三单位", binary.slice(-3,-2));
        console.log("温度单位功能", binary.slice(-4,-3));
        console.log("气压单位功能", binary.slice(-5,-4));
        console.log("风速单位功能", binary.slice(-6,-5));
        console.log("赋值结果",(binary.slice(-3,-2)==="1")?['hpa', 'inHg', 'mmHg']:['hpa', 'inHg', 'mmHg'].slice(0,2))
        console.log("赋值结果",(binary.slice(-4,-3)==="1")?['km/h', 'mph', 'm/s']:['km/h', 'mph', 'm/s'].slice(0,2))
        console.log("气压显示情况：",(binary.slice(-2,-1)==="1"))
        // 功能赋值：
        const pressure3Unit = binary.slice(-3, -2) === '1';
        const wind3Unit = binary.slice(-2, -1) === '1';

        const pressureEnable = binary.slice(-5, -4) === '1';
        const windEnable = binary.slice(-6, -5) === '1';
        const temperatureEnable = binary.slice(-4, -3) === '1';
        const rainEnable = binary.slice(-1) === '1';

        // 气压
        const showPressure = pressure3Unit || pressureEnable;
        const pressureOptions = (pressureEnable && !pressure3Unit)
          ? ['hpa', 'inHg']
          : (pressure3Unit && !pressureEnable)
            ? ['hpa', 'inHg', 'mmHg']
            : (pressureEnable && pressure3Unit)
              ? ['hpa', 'inHg'] // 👈 同时开启时显示二单位
              : [];

        // 风速
        const showWind = wind3Unit || windEnable;
        const windOptions = (windEnable && !wind3Unit)
          ? ['km/h', 'mph']
          : (wind3Unit && !windEnable)
            ? ['km/h', 'mph', 'm/s']
            : (windEnable && wind3Unit)
              ? ['km/h', 'mph'] // 👈 同时开启时显示二单位
              : [];

        setUnitControls({
          showTemperature: temperatureEnable,
          showPressure,
          showWind,
          showRain: rainEnable,
          pressureOptions,
          windOptions
        });


        
      })
      .catch(error => {
        console.log("失败：" + error);
    });
  });
  const logAllUnits = () => {
    const languageOptions = ['英文', '德文', '法文', '意大利', '荷兰', '西班牙', '葡萄牙', '波兰', '丹麦', '捷克', '斯洛伐克', '瑞典', '芬兰'];
    const brightnessOptions = ['L1', 'L2', 'L3', 'L4', 'L5'];
  
    const lightTimerOptions = Array.from({ length: 241 }, (_, i) => {
      if (i < 60) return `${i} 秒`;
      const min = Math.floor(i / 60);
      const sec = i % 60;
      return `${min}分${sec}秒`;
    }).concat('永不关闭');
  
    console.log('当前设置：');
    console.log(`时间格式: ${timeFormat ? '12HR' : '24HR'}`);
    console.log(`日期格式: ${dateFormat ? 'YMD' : 'DMY'}`);
    console.log(`温度单位: ${temperature ? '℃' : '℉'}`);
    console.log(`气压单位: ${pressure}`);
    console.log(`风速单位: ${wind}`);
    console.log(`雨量单位: ${rain ? 'mm' : 'INCH'}`);
    console.log(`声控模式: ${soundMode ? 'on' : 'off'}`);
    console.log(`光敏模式: ${lightMode ? 'on' : 'off'}`);
    console.log(`星期语言: ${languageOptions[languageIndex]}`);
    console.log(`灯光定时: ${lightTimerOptions[lightTimerIndex]}`);
    console.log(`亮度: ${brightnessOptions[dayBrightnessIndex]}`);
    console.log(`夜间亮度: ${brightnessOptions[nightBrightnessIndex]}`);
  };
  

  const RadioGroup = ({ options, selected, onChange }: any) =>
    options.map((item: string) => (
      <Checkbox
        key={item}
        value={selected === item}
        onChange={() => onChange(item)}
      >
        <Text className={Styles.leftViewtextview2}>{item}</Text>
      </Checkbox>
    ));

    const applyAllSettings = () => {
      setTimeFormat(true);  // 设置时间格式为12HR
      setDateFormat(true);   // 设置日期格式为YMD
      setTemperature(true);  // 设置温度为℃  
      setPressure('mmHg');   // 设置气压为mmHg
      setWind('m/s');        // 设置风速为m/s
      setRain(true);         // 设置雨量单位为mm
      setSoundMode(true);    // 设置声控模式开启
      setLightMode(false);    // 设置光敏模式开启
      setLanguageIndex(0);   // 设置语言为英文
      setLightTimerIndex(0); // 设置灯光定时为0秒
      setDayBrightnessIndex(3); // 设置亮度为L3
      setNightBrightnessIndex(2); // 设置夜间亮度为L3
    };
    

    

    
    //解码输入方法：
    const applySettingsFromCode = (code: string) => {
      const settings = code.match(/.{4}/g); // 每4位一组
    
      if (!settings || settings.length !== 12) {
        console.error("无效的设置编码，应包含12组数据（共48位）");
        return;
      }
    
      settings.forEach(pair => {
        const index = parseInt(pair.slice(0, 2), 16); // 编号为十六进制
        const value = parseInt(pair.slice(2, 4), 16); // 值为十六进制
    
        switch (index) {
          // case 1: setTimeFormat(value === 1); break;              // 1 = 12小时制，0 = 24小时制
          // case 2: setDateFormat(value === 1); break;              // 1 = YMD，0 = MDY
          case 3: setTemperature(value === 1); break;             // 1 = ℃，0 = ℉
          case 4:
            setPressure(['hpa','inHg','mmHg'][value] || 'hpa'); break;
          case 5:
            setWind(['km/h','mph','m/s'][value] || 'km/h'); break;
          case 6: setRain(value === 0); break;                    // 1 = mm，0 = inch
          // case 7: setSoundMode(value === 1); break;               // 1 = 开，0 = 关
          // case 8: setLightMode(value === 1); break;               // 1 = 开，0 = 关
          // case 9: setLanguageIndex(value); break;                 // 语言索引
          // case 10: setLightTimerIndex(value); break;             // 灯光定时索引
          // case 11: setDayBrightnessIndex(value); break;          // 日间亮度索引
          // case 12: setNightBrightnessIndex(value); break;        // 夜间亮度索引
          default:
            console.warn(`未知编号: ${index}`);
        }
      });
    };

    //设置页面跳转
    const goToNewSettingsPage = () => {
      console.log('跳转');
      new Promise<void>((resolve, reject) => {
        try {
          navigateTo({
            url: '/pages/NewSettings/index',
          });
          resolve();
        } catch (err) {
          reject(err);
        }
      }).catch((err) => {
        console.error('跳转失败', err);
      });
    };

    const sendtodevice = () => {
      const pad = (num: number) => num.toString(16).padStart(2, '0').toUpperCase();

      const codes = [
        `01${pad(timeFormat ? 1 : 0)}`,                     
        `02${pad(dateFormat ? 1 : 0)}`,                     
        `03${pad(temperature ? 1 : 0)}`,                    
        `04${pad(['hpa','inHg','mmHg'].indexOf(pressure))}`, 
        `05${pad(['km/h','mph','m/s'].indexOf(wind))}`, 
        `06${pad(rain ? 0 : 1)}`,
        `07${pad(soundMode ? 1 : 0)}`,                      
        `08${pad(lightMode ? 1 : 0)}`,                      
        `09${pad(languageIndex)}`,
        `0A${pad(lightTimerIndex)}`,
        `0B${pad(dayBrightnessIndex)}`,
        `0C${pad(nightBrightnessIndex)}`
      ];

      const code = codes.join('');
      console.log("编码结果：", code);

      publishDps({
        deviceId,
        dps: { 129: repackSettings(code)},
        mode: 1,
        pipelines: [0, 1, 2, 3, 4, 5, 6],
        options: {},
        success: (res) => {
          console.log('设置编码成功发送到设备：', res);
          console.log('设置编码成功发送到设备：', repackSettings(code));
        },
        fail: (error) => {
          console.log('发送到设备失败：', error);
        }
      });

      encodeSettings();
      //下发其他设置:
      publishDps({
        deviceId,
        dps: { 139: sendcode },
        mode: 1,
        pipelines: [0, 1, 2, 3, 4, 5, 6],
        options: {},
        success: (res) => {
          console.log('设置编码成功发送到设备：', res,"发送内容：",sendcode);
        },
        fail: (error) => {
          console.log('发送到设备失败：', error);
        }
      });
      
      setStorage({
        key: 'settings',
        data:repackSettings(code),
        success: () => {
          console.log('设置字符串存储成功');
          console.log('设置存储的字符串:', repackSettings(code));
        },
        fail: (err) => {
          console.error('存储失败', err);
        }
      });
    };
    usePageEvent('onUnload', () => {
        sendtodevice();
        console.log('页面卸载，发送数据到设备');
      });
    //临时预设方法(测试完后需要删除，改为使用原码)：
    function repackSettings(
      originalCode: string,
      sourceKeys: string[] = ['03', '04', '05', '06']
    ): string {
      // 1. 按4位一组拆分原始编码
      const groups = originalCode.match(/.{4}/g) || [];

      // 2. 构建提取值的映射表 { 原始序号: 值 }
      const valueMap: Record<string, string> = {};
      sourceKeys.forEach(key => {
        const found = groups.find(g => g.startsWith(key));
        valueMap[key] = found ? found.slice(2) : '00'; // 默认值00
      });

      // 3. 按新序号重新封装
      return sourceKeys
        .map((key, index) => {
          const newSeq = (index + 1).toString().padStart(2, '0'); // 01,02,03...
          return `${newSeq}${valueMap[key]}`;
        })
        .join('');
    }
    //临时解码方法：
    function unpackSettings(
      packedCode: string,
      sourceKeys: string[] = ['03', '04', '05', '06']
    ): string {
      // 1. 按4位一组拆分处理后的编码
      const groups = packedCode.match(/.{4}/g) || [];

      // 2. 构建新序号到原始序号的映射
      const reverseMap: Record<string, string> = {};
      sourceKeys.forEach((key, index) => {
        const newSeq = (index + 1).toString().padStart(2, '0'); // 01, 02, 03...
        reverseMap[newSeq] = key;
      });

      // 3. 初始化完整的12组编码（默认0000）
      const fullCode: string[] = Array(12).fill('0000');

      // 4. 填充值到对应原始序号
      groups.forEach(group => {
        const newSeq = group.slice(0, 2);
        const value = group.slice(2);
        const originalSeq = reverseMap[newSeq];
        if (originalSeq) {
          const index = parseInt(originalSeq) - 1; // 转数组索引
          fullCode[index] = `${originalSeq}${value}`;
        }
      });

      // 5. 补全其他序号（01-12）
      for (let i = 0; i < 12; i++) {
        const seq = (i + 1).toString().padStart(2, '0');
        if (fullCode[i] === '0000') {
          fullCode[i] = `${seq}00`;
        }
      }

      return fullCode.join('');
    }

    console.log("尝试获取固件ID")
    
    const parseBinaryConfig = (binaryStr: string) => {
      // 验证输入
      if (binaryStr.length !== 32 || !/^[01]+$/.test(binaryStr)) {
        console.error("输入必须是32位二进制字符串");
        return;
      }

      // 1. 按8位一组切分
      const group1 = binaryStr.slice(0, 8);    // 00001111 → 控制位组
      const group2 = binaryStr.slice(8, 16);   // 00011111 → 控制位组
      const group3 = binaryStr.slice(16, 24);  // 11111111 → 语言支持
      const group4 = binaryStr.slice(24, 32);  // 00011111 → 亮度等级

      // 2. 生成控制位组合（group1后4位 + group2后5位）
      const controlBits = (group1.slice(-4) + group2.slice(-5)).padEnd(9, '0').slice(0, 9);

      // 3. 构造虚拟的"编号+值"分组（模拟applySettingsFromCode的格式）
      const virtualGroups = [
        `01${controlBits[0]}`,  // isSound
        `02${controlBits[1]}`,  // isLanguage
        `03${controlBits[2]}`,  // isDate
        `04${controlBits[3]}`,  // isTime
        `05${controlBits[4]}`,  // isNightbright
        `06${controlBits[5]}`,  // isNighttime
        `07${controlBits[6]}`,  // isLight
        `08${controlBits[7]}`,  // isDaybright
        `09${controlBits[8]}`,  // isLighttime
        `10${parseInt(group3, 2).toString(16).padStart(2, '0')}`,  // languageSupportHex
        `11${parseInt(group4, 2).toString(16).padStart(2, '0')}`   // brightnessHex
      ];

      // 4. 统一处理逻辑（仿照applySettingsFromCode）
      virtualGroups.forEach(pair => {
        const index = parseInt(pair.slice(0, 2), 10); // 十进制编号
        const value = pair.slice(2);

        switch (index) {
          case 1: setIsSound(value === '1'); break;
          case 2: setIsLanguage(value === '1'); break;
          case 3: setIsDate(value === '1'); break;
          case 4: setIsTime(value === '1'); break;
          case 5: setisNightbright(value === '1'); break;
          case 6: setisNighttime(value === '1'); break;
          case 7: setIsLight(value === '1'); break;
          case 8: setisDaybright(value === '1'); break;
          case 9: setisLighttime(value === '1'); break;
          case 10: setLightTimerMax((parseInt(value, 16)+1)); break;
          case 11: setbrightnessHex(parseInt(value, 16)); break;
          default:
            console.warn(`未知编号: ${index}`);
        }
      });
    };

    function processKeyValuePairs(str) {
      // 1. 按4位一组切割字符串
      const segments = [];
      for (let i = 0; i < str.length; i += 4) {
        segments.push(str.slice(i, i + 4));
      }

      // 2. 处理每个键值对
      segments.forEach(segment => {
        if (segment.length === 4) {
          const key = segment.slice(0, 2);
          const value = segment.slice(2);
          
          // 3. 使用switch-case根据不同键处理值
          switch (key) {
            case "05": // 时间格式
              console.log("设置值时间格式：", value == "00");
              setTimeFormat(value == "00"); // 00=12小时制，01=24小时制
              break;
            case "06": // 日期格式
              console.log("设置值日期格式：", value == "00");
              setDateFormat(value == "00"); // 0=YMD，1=MDY
              break;
            case "07": // 星期语言
              console.log("设置值星期语言：", parseInt(value, 16));
              setLanguageIndex(parseInt(value, 16)); // 直接传递数值
              break;
            case "08": // 声控模式
              console.log("设置值声控模式：", value == "00");
              setSoundMode(value == "01"); // 1=开，0=关
              break;
            case "09": // 光敏模式
              console.log("设置值光敏模式：", value == "00");
              setLightMode(value == "01"); // 1=开，0=关
              break;
            case "0a": // 灯光定时
              console.log("设置值灯光定时：", parseInt(value, 16));
              setLightTimerIndex(parseInt(value, 16));
              break;
            case "0b": // 日间亮度
              console.log("设置值日间亮度：", parseInt(value, 16));
              setDayBrightnessIndex(parseInt(value, 16));
              break;
            case "0c": // 夜间亮度
              console.log("设置值夜间亮度：", parseInt(value, 16));
              setNightBrightnessIndex(parseInt(value, 16));
              break;
            default:
              console.warn(`未知配置项: 0x${key}`);
          }
        }
      });
    }

    //打印编码输出
    const encodeSettings = () => {
      const pad = (num: number) => num.toString(16).padStart(2, '0').toUpperCase();
      const codes = [
        `05${pad(timeFormat ? 0 : 1)}`,                     // 时间格式
        `06${pad(dateFormat ? 0 : 1)}`,                     // 日期格式
        `07${pad(languageIndex)}`,                          // 语言
        `08${pad(soundMode ? 1 : 0)}`,                      // 声控模式
        `09${pad(lightMode ? 1 : 0)}`,                      // 光敏模式
        `0a${pad(lightTimerIndex)}`,                        // 灯光定时
        `0b${pad(dayBrightnessIndex)}`,                     // 亮度
        `0c${pad(nightBrightnessIndex)}`                    // 夜间亮度
      ];
      console.log("编码结果：", codes.join(''));
      setsendcode(codes.join(''));
    };

    // 加载状态管理
  const [isLoading, setIsLoading] = useState(true);
  
  // 移除不必要的实时打印定时器
  useEffect(() => {
    const timer = setTimeout(() => {
      if (isLoading) {
        console.warn("数据加载超时，强制隐藏加载状态");
        showToast({
          title: "读取失败",
          icon: "none",
          duration: 2000
        });
        setIsLoading(false);
      }
    }, 10000); // 10秒超时保护
    
    return () => clearTimeout(timer);
  }, [isLoading]);

  return (
    <>
      {isLoading && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 9999,
          }}
        >
          <p style={{ color: 'white', marginTop: '16px' }}>加载中...</p>
        </div>
      )}

      {/* 无论是否加载中，都显示导航栏，避免页面跳动 */}
      <NavBar title={Strings.getLang("setting")} leftArrow  onClickLeft={() => {sendtodevice(); onClickLeft();}} />
      {/* 时间格式 */}
      {isTime && (
        <View className={Styles.alarm}>
          <View className={Styles.leftView}>
            <Image
              src={require('@/pages/assets/shjiangeshiq.png')}
              style={{ width: '40rpx', height: '40rpx' }}
            />
            <Text className={Styles.leftViewtextview1}>{Strings.getLang("timeFormat")}</Text>
          </View>
          <View className={Styles.rightView}>
            <Checkbox value={timeFormat} onChange={() => setTimeFormat(true)}>
              <Text className={Styles.leftViewtextview2}>12HR</Text>
            </Checkbox>
            <View className={Styles.leftView111}></View>
            <Checkbox value={!timeFormat} onChange={() => setTimeFormat(false)}>
              <Text className={Styles.leftViewtextview2}>24HR</Text>
            </Checkbox>
          </View>
        </View>
      )}

      {/* 日期格式 */}
      {isDate && (
        <View className={Styles.alarm}>
          <View className={Styles.leftView}>
            <Text className={Styles.leftViewtextview1}>{Strings.getLang("dateFormat")}</Text>
          </View>
          <View className={Styles.rightView}>
            <Checkbox value={dateFormat} onChange={() => setDateFormat(true)}>
              <Text className={Styles.leftViewtextview2}>YMD</Text>
            </Checkbox>
            <View className={Styles.leftView111}></View>
            <Checkbox value={!dateFormat} onChange={() => setDateFormat(false)}>
              <Text className={Styles.leftViewtextview2}>DMY</Text>
            </Checkbox>
          </View>
        </View>
      )}

      {/* 温度单位 - 仅控制显示 */}
  {unitControls.showTemperature && (
    <View className={Styles.alarm}>
      <View className={Styles.leftView}>
        <Image src={require('@/pages/assets/shezhiwendu.png')} style={{ width: '40rpx', height: '40rpx' }} />
        <Text className={Styles.leftViewtextview1}>{Strings.getLang('temper')}</Text>
      </View>
      <View style={{ 
        backgroundColor: 'rgb(246, 247, 251)',
        borderRadius: '8rpx',
        padding: '10rpx 20rpx',
        marginLeft: '20rpx'
      }}>
        <Picker
          range={['℃', '℉']}
          value={temperature ? 1 : 0}
          onChange={(e) => setTemperature(e.detail.value === 1)}
          cancelText={Strings.getLang("cancelText")}
          confirmText={Strings.getLang("confirmText")}
        >
          <Text className={Styles.leftViewtextview2}>
            {temperature ? '℉' : '℃'}
          </Text>
        </Picker>
      </View>
    </View>
  )}

  {/* 气压单位 - 控制显示和选项 */}
  {/* {unitControls.showPressure && (
    <View className={Styles.alarm}>
      <View className={Styles.leftView}>
        <Image src={require('@/pages/assets/shezhiqiya.png')} style={{ width: '40rpx', height: '40rpx' }} />
        <Text className={Styles.leftViewtextview1}>{Strings.getLang('pressure')}</Text>
      </View>
      <View style={{ 
        backgroundColor: 'rgb(246, 247, 251)',
        borderRadius: '8rpx',
        padding: '10rpx 20rpx',
        marginLeft: '20rpx'
      }}>
        <Picker
          range={unitControls.pressureOptions}
          value={unitControls.pressureOptions.indexOf(pressure)}
          onChange={(e) => {
            if (e.detail.value >= 0 && e.detail.value < unitControls.pressureOptions.length) {
              setPressure(unitControls.pressureOptions[e.detail.value]);
            }
          }}
        >
          <Text className={Styles.leftViewtextview2}>
            {pressure}
          </Text>
        </Picker>
      </View>
    </View>
  )} */}

  {/* 风速单位 - 控制显示和选项 */}
  {unitControls.showWind && (
    <View className={Styles.alarm}>
      <View className={Styles.leftView}>
        <Image src={require('@/pages/assets/shezhifengshu.png')} style={{ width: '40rpx', height: '40rpx' }} />
        <Text className={Styles.leftViewtextview1}>{Strings.getLang('windSpeed')}</Text>
      </View>
      <View style={{ 
        backgroundColor: 'rgb(246, 247, 251)',
        borderRadius: '8rpx',
        padding: '10rpx 20rpx',
        marginLeft: '20rpx'
      }}>
        <Picker
          range={unitControls.windOptions}
          value={unitControls.windOptions.indexOf(wind)}
          onChange={(e) => {
            if (e.detail.value >= 0 && e.detail.value < unitControls.windOptions.length) {
              setWind(unitControls.windOptions[e.detail.value]);
            }
          }}
          cancelText={Strings.getLang("cancelText")}
          confirmText={Strings.getLang("confirmText")}
        >
          <Text className={Styles.leftViewtextview2}>
            {wind}
          </Text>
        </Picker>
      </View>
    </View>
  )}

  {/* 雨量单位 - 仅控制显示 */}
  {unitControls.showRain && (
    <View className={Styles.alarm}>
      <View className={Styles.leftView}>
        <Image src={require('@/pages/assets/shezhiyuliang.png')} style={{ width: '40rpx', height: '40rpx' }} />
        <Text className={Styles.leftViewtextview1}>{Strings.getLang('rainfall')}</Text>
      </View>
      <View style={{ 
        backgroundColor: 'rgb(246, 247, 251)',
        borderRadius: '8rpx',
        padding: '10rpx 20rpx',
        marginLeft: '20rpx'
      }}>
        <Picker
          range={['mm', 'INCH']}
          value={rain ? 0 : 1}
          onChange={(e) => setRain(e.detail.value === 0)}
          cancelText={Strings.getLang("cancelText")}
          confirmText={Strings.getLang("confirmText")}
        >
          <Text className={Styles.leftViewtextview2}>
            {rain ? 'mm' : 'INCH'}
          </Text>
        </Picker>
      </View>
    </View>
  )}
      {/* 声控模式 */}
      {isSound && (
        <View className={Styles.alarm}>
          <View className={Styles.leftView}>
            <Text className={Styles.leftViewtextview1}>{Strings.getLang("voiceControl")}</Text>
          </View>
          <View className={Styles.rightView}>
            <Checkbox value={soundMode} onChange={() => setSoundMode(true)}>
              <Text className={Styles.leftViewtextview2}>on</Text>
            </Checkbox>
            <View className={Styles.leftView111}></View>
            <Checkbox value={!soundMode} onChange={() => setSoundMode(false)}>
              <Text className={Styles.leftViewtextview2}>off</Text>
            </Checkbox>
          </View>
        </View>
      )}

      {/* 光敏模式 */}
      {isLight && (
        <View className={Styles.alarm}>
          <View className={Styles.leftView}>
            <Text className={Styles.leftViewtextview1}>{Strings.getLang("lightSensitivityMode")}</Text>
          </View>
          <View className={Styles.rightView}>
            <Checkbox value={lightMode} onChange={() => setLightMode(true)}>
              <Text className={Styles.leftViewtextview2}>on</Text>
            </Checkbox>
            <View className={Styles.leftView111}></View>
            <Checkbox value={!lightMode} onChange={() => setLightMode(false)}>
              <Text className={Styles.leftViewtextview2}>off</Text>
            </Checkbox>
          </View>
        </View>
      )}


      {/* 星期语言 */}
      {isLanguage && (
        <View className={Styles.alarm}>
          <View className={Styles.leftView}>
            <Text className={Styles.leftViewtextview1}>{Strings.getLang("weekdayLanguage")}</Text>
          </View>
          <Picker
            range={supportedLanguages.map(l => l.name)}
            value={languageIndex}
            onChange={(e) => setLanguageIndex(e.detail.value)}
          >
            <View className={Styles.rightView}>
              <Text className={Styles.leftViewtextview2}>
                {supportedLanguages[languageIndex]?.name}
              </Text>
            </View>
          </Picker>
        </View>
      )}

      {/* 灯光定时 */}
      {isLighttime && (
        <View className={Styles.alarm}>
          <View className={Styles.leftView}>
            <Text className={Styles.leftViewtextview1}>{Strings.getLang("lightTimer")}</Text>
          </View>
          <View style={{ 
            backgroundColor: 'rgb(246, 247, 251)',
            borderRadius: '8rpx',
            padding: '10rpx 20rpx',
            marginLeft: '20rpx'
          }}>
            <Picker
              range={["关闭", ...Array.from({ length: lightTimerMax - 1 }, (_, i) => {
                if (i < 59) return `${i + 1}秒`; // 因为第一位已经是 "关闭"，所以从 1 开始
                const min = Math.floor((i + 1) / 60);
                const sec = (i + 1) % 60;
                return `${min}分${sec}秒`;
              })]}
              value={lightTimerIndex}
              onChange={(e) => setLightTimerIndex(e.detail.value)}
            >
              <View className={Styles.rightView}>
                <Text className={Styles.leftViewtextview2}>
                  {
                    Array.from({ length: 241 }, (_, i) => {
                      if (i < 60) return `${i} 秒`;
                      const min = Math.floor(i / 60);
                      const sec = i % 60;
                      return `${min}分${sec}秒`;
                    }).concat('永不关闭')[lightTimerIndex]
                  }
                </Text>
              </View>
            </Picker>
          </View>
        </View>
      )}

      {/* 日间亮度 */}
      {isDaybright && (
      <View className={Styles.alarm}>
        <View className={Styles.leftView}>
          <Text className={Styles.leftViewtextview1}>{Strings.getLang("brightness")}</Text>
        </View>
        <View style={{ 
          backgroundColor: 'rgb(246, 247, 251)',
          borderRadius: '8rpx',
          padding: '10rpx 20rpx',
          marginLeft: '20rpx'
        }}>
          <Picker
            range={brightnessOptions}
            value={dayBrightnessIndex}
            onChange={(e) => setDayBrightnessIndex(e.detail.value)}
          >
            <View className={Styles.rightView}>
              <Text className={Styles.leftViewtextview2}>
                {brightnessOptions[dayBrightnessIndex]}
              </Text>
            </View>
          </Picker>
        </View>
      </View>)}

      {/* 夜间亮度 */}
      {isNightbright && (
      <View className={Styles.alarm}>
        <View className={Styles.leftView}>
          <Text className={Styles.leftViewtextview1}>{Strings.getLang("nightBrightness")}</Text>
        </View>
        <View style={{ 
          backgroundColor: 'rgb(246, 247, 251)',
          borderRadius: '8rpx',
          padding: '10rpx 20rpx',
          marginLeft: '20rpx'
        }}>
          <Picker
            range={brightnessOptions}
            value={nightBrightnessIndex}
            onChange={(e) => setNightBrightnessIndex(e.detail.value)}
          >
            <View className={Styles.rightView}>
              <Text className={Styles.leftViewtextview2}>
                {brightnessOptions[nightBrightnessIndex]}
              </Text>
            </View>
          </Picker>
        </View>
      </View>
      )}

      {/* 夜间时段 */}
      {/* shjiangeshiq */}
      {isNighttime && (
      <View className={Styles.alarm}>
        <View className={Styles.leftView}>
          <Image src={require('@/pages/assets/shjiangeshiq.png')} style={{ width: '40rpx', height: '40rpx' }} />
          <Text className={Styles.leftViewtextview1}>{Strings.getLang("nighttime")}</Text>
        </View>
        <View onClick={goToNewSettingsPage}>跳转</View>
      </View>
      )}

      {/* 底部按钮 */}
      {/* <View style={{ margin: '20rpx 40rpx' }}>
        <Button onClick={logAllUnits} type="primary">
          打印当前单位设置
        </Button>
      </View>

      <View style={{ margin: '20rpx 40rpx' }}>
        <Button onClick={applyAllSettings} type="primary">
          应用所有设置
        </Button>

        <Button onClick={encodeSettings}>打印编码输出</Button>
        <Button onClick={() => applySettingsFromCode("0101020103010401050006010701080009000A1F0B020C00")}>
          应用编码设置
        </Button>
        <Button onClick={() => parseBinaryConfig("00001011000111111111111100011111")}>
          应用32设置
        </Button>
        
      </View> */}
    </>
  );
}

export default Setting;
