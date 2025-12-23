package com.safety.safetysystem.controller;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.ModelAndView;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;

import com.safety.safetysystem.model.Employee;
import com.safety.safetysystem.model.Incidents;
import com.safety.safetysystem.model.Officers;
import com.safety.safetysystem.repo.ChecklistRepo;
import com.safety.safetysystem.repo.EmployeeRepo;
import com.safety.safetysystem.repo.IncidentRepo;
import com.safety.safetysystem.repo.SafetyOfficerRepo;

@Controller
@RequestMapping("/admin")
public class AdminController {

    @Autowired
    SafetyOfficerRepo soRepo;

    @Autowired
    EmployeeRepo eoRepo;

    @Autowired
    IncidentRepo ioRepo;
    @Autowired
    ChecklistRepo clRepo;

    // ---------------------- ADMIN PAGE -------------------------

    @RequestMapping("/adminpage")
    public String adminpage() {
        return "admin/adminpage";
    }

    // ---------------------- SAFETY OFFICER CRUD -------------------------

    @RequestMapping("/addsafetyofficer")
    public String addsafetyoffice() {
        return "admin/addsafetyofficer";
    }

    @RequestMapping("/addsafetyofficerdb")
    public String addsafetyofficerdb(HttpServletRequest request) {

        Officers obj = new Officers();
        obj.setName(request.getParameter("name"));
        obj.setDateofbirth(request.getParameter("dateofbirth"));
        obj.setGender(request.getParameter("gender"));
        obj.setAddress(request.getParameter("address"));
        obj.setMobileno(request.getParameter("mobileno"));
        obj.setEmergencycontactpersonname(request.getParameter("emergencycontactpersonname"));
        obj.setEmergencycontactnum(request.getParameter("emergencycontactnum"));
        obj.setBloodgroup(request.getParameter("bloodgroup"));
        obj.setQualification(request.getParameter("qualification"));
        obj.setDesignation(request.getParameter("designation"));
        obj.setExperience(request.getParameter("experience"));
        obj.setCurrentsalary(request.getParameter("currentsalary"));

        soRepo.save(obj);

        return "redirect:/admin/safetydepartment";
    }

    @RequestMapping("/safetydepartment")
    public String safetydepartment(Model m) {
        List<Officers> list = soRepo.findAll();
        m.addAttribute("officers", list);
        return "admin/safetydepartment";
    }

    @RequestMapping("/editsafetydep")
    public String editsafetydep(HttpServletRequest request, Model m, HttpSession session) {

        int sid = Integer.parseInt(request.getParameter("sid"));
        session.setAttribute("SID", sid);

        List<Officers> obj = soRepo.selectById(sid);
        m.addAttribute("officers", obj);

        return "admin/editsafetydep";
    }

    @RequestMapping("/editsafetydepdb")
    public String editsafetydepdb(HttpServletRequest request) {

        int sid = Integer.parseInt(request.getParameter("sid"));
        Officers obj = soRepo.findById(sid).orElse(null);

        if (obj != null) {
            obj.setAddress(request.getParameter("address"));
            obj.setMobileno(request.getParameter("mobileno"));
            obj.setEmergencycontactpersonname(request.getParameter("emergencycontactpersonname"));
            obj.setEmergencycontactnum(request.getParameter("emergencycontactnum"));
            obj.setBloodgroup(request.getParameter("bloodgroup"));
            obj.setQualification(request.getParameter("qualification"));
            obj.setDesignation(request.getParameter("designation"));
            obj.setExperience(request.getParameter("experience"));
            obj.setCurrentsalary(request.getParameter("currentsalary"));

            soRepo.save(obj);
        }

        return "redirect:/admin/safetydepartment";
    }

    @RequestMapping("/deletesafetydepdb")
    public String deletesafetydepdb(HttpServletRequest request) {
        int sid = Integer.parseInt(request.getParameter("sid"));
        soRepo.deleteById(sid);
        return "redirect:/admin/safetydepartment";
    }

    // ---------------------- EMPLOYEE -------------------------

    @RequestMapping("/employeedetails")
    public String employeedetails(Model m) {
        List<Employee> list = eoRepo.findAll();
        m.addAttribute("employees", list);
        return "admin/employeedetails";
    }

    // ---------------------- GENERAL CHECKLIST -------------------------

  
    // 🔹 Show Checklist List Page
    @RequestMapping("/generalchecklist")
    public ModelAndView viewChecklist(Model m) {
        m.addAttribute("checklist", clRepo.findAll());
        return new ModelAndView("admin/generalchecklist");
    }
    // ---------------------- INCIDENT APPROVAL -------------------------

    @RequestMapping("/incidentapproval")
    public String incidentapproval(Model model) {
        List<Incidents> list = ioRepo.findAll();
        model.addAttribute("incidentList", list);
        return "admin/incidentapproval";
    }

    @RequestMapping("/incidentstatusedit")
    public String showAllIncidents(Model model) {
        List<Incidents> list = ioRepo.findAll();
        model.addAttribute("incidentList", list);
        return "admin/incidentstatusedit";
    }

    @RequestMapping("/updatestatus")
    public String updateStatus(@RequestParam("id") int id,
                               @RequestParam("status") String status) {

        Incidents obj = ioRepo.findById(id).orElse(null);

        if (obj != null) {
            obj.setStatus(status);
            ioRepo.save(obj);
        }

        return "redirect:incidentstatusedit";
    }

}
